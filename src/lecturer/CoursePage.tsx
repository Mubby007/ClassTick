import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { fetchAttendance, wasEligible } from "../lib/attendance";
import { downloadCsv, safeFilename } from "../lib/csv";
import { ATTENDANCE_THRESHOLD } from "../constants/constant";
import AppHeader from "../AppHeader";
import TextField from "../auth/TextField";

interface Course {
  id: string;
  course_title: string;
  course_code: string;
  join_code: string;
}

interface StudentRow {
  id: string;
  student_id: string;
  enrolled_at: string;
  profiles: { full_name: string; student_id: string | null } | null;
}

interface SessionRow {
  id: string;
  name: string | null;
  start_time: string;
  end_time: string | null;
  status: "active" | "closed";
  attendance: { count: number }[];
}

type Status = "loading" | "ready" | "notfound" | "error";
type Tab = "students" | "sessions";

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(iso));

const sessionLabel = (s: SessionRow) => s.name || `Session on ${formatDate(s.start_time)}`;

interface Stat {
  held: number;
  attended: number;
}

function RateCell({ stat }: { stat?: Stat }) {
  if (!stat || stat.held === 0) return <span className="text-gray-600">—</span>;
  const pct = Math.round((stat.attended / stat.held) * 100);
  const ok = pct >= ATTENDANCE_THRESHOLD;
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold " +
        (ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")
      }
    >
      {pct}%
      <span className="font-normal">
        ({stat.attended}/{stat.held})
      </span>
    </span>
  );
}

export default function CoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [status, setStatus] = useState<Status>("loading");
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [summary, setSummary] = useState<Record<string, Stat>>({});
  const [tab, setTab] = useState<Tab>("sessions");
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [naming, setNaming] = useState(false);
  const [sessionName, setSessionName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    if (!courseId) return;
    setStatus("loading");

    const [c, s, sess, summ] = await Promise.all([
      supabase
        .from("courses")
        .select("id, course_title, course_code, join_code")
        .eq("id", courseId)
        .maybeSingle(),
      supabase
        .from("enrollments")
        .select("id, student_id, enrolled_at, profiles:student_id(full_name, student_id)")
        .eq("course_id", courseId)
        .order("enrolled_at", { ascending: false }),
      supabase
        .from("sessions")
        .select("id, name, start_time, end_time, status, attendance(count)")
        .eq("course_id", courseId)
        .order("start_time", { ascending: false })
        .limit(100),
      supabase.rpc("course_attendance_summary", { p_course_id: courseId }),
    ]);

    if (c.error || s.error || sess.error) {
      setStatus("error");
      return;
    }
    if (!c.data) {
      setStatus("notfound");
      return;
    }

    setCourse(c.data as Course);
    setStudents((s.data ?? []) as unknown as StudentRow[]);
    setSessions((sess.data ?? []) as unknown as SessionRow[]);
    // Percentages are a bonus: if the function isn't installed yet, show "—".
    const map: Record<string, Stat> = {};
    for (const r of (summ.data ?? []) as {
      student_id: string;
      sessions_held: number;
      sessions_attended: number;
    }[]) {
      map[r.student_id] = { held: Number(r.sessions_held), attended: Number(r.sessions_attended) };
    }
    setSummary(map);
    setStatus("ready");
  }, [courseId]);

  useEffect(() => {
    document.title = "Course | AttendEase";
    void load();
    return () => window.clearTimeout(copyTimer.current);
  }, [load]);

  const activeSession = sessions.find((s) => s.status === "active");

  async function copyCode() {
    if (!course) return;
    try {
      await navigator.clipboard.writeText(course.join_code);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied("idle"), 2000);
  }

  function onStartClick() {
    if (!course) return;
    if (activeSession) {
      navigate(`/lecturer/courses/${course.id}/sessions/${activeSession.id}`);
      return;
    }
    setSessionName(`Week ${sessions.length + 1}`);
    setNameError(undefined);
    setStartError(null);
    setNaming(true);
  }

  async function startSession(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!course || starting) return;
    const name = sessionName.trim();
    if (!name) {
      setNameError("Give this session a name, e.g. Week 1.");
      return;
    }
    if (name.length > 60) {
      setNameError("Keep the name under 60 characters.");
      return;
    }
    setNameError(undefined);
    setStarting(true);
    setStartError(null);

    const { data, error } = await supabase
      .from("sessions")
      .insert({ course_id: course.id, name })
      .select("id")
      .single();

    if (error || !data) {
      setStartError(
        error?.code === "23505"
          ? "A session is already open for this course. Reload the page to resume it."
          : "We couldn't start the session. Try again in a moment."
      );
      setStarting(false);
      return;
    }
    navigate(`/lecturer/courses/${course.id}/sessions/${data.id}`);
  }

  async function exportAll() {
    if (!course || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const ordered = [...sessions].reverse(); // oldest first
      const records = await fetchAttendance(ordered.map((s) => s.id));
      const attended = new Set(records.map((r) => `${r.session_id}:${r.student_id}`));

      const header = [
        "Name",
        "Matric no.",
        ...ordered.map(sessionLabel),
        "Sessions attended",
        "Sessions held",
        "Attendance %",
      ];
      const body = [...students]
        .sort((a, b) => (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? ""))
        .map((st) => {
          let present = 0;
          let held = 0;
          const cells = ordered.map((s) => {
            if (attended.has(`${s.id}:${st.student_id}`)) {
              present += 1;
              held += 1;
              return "Present";
            }
            if (wasEligible(st.enrolled_at, s.end_time)) {
              held += 1;
              return "Absent";
            }
            return "—"; // had not joined the course yet
          });
          return [
            st.profiles?.full_name ?? "Unknown",
            st.profiles?.student_id ?? "",
            ...cells,
            present,
            held,
            held > 0 ? `${Math.round((present / held) * 100)}%` : "",
          ];
        });

      downloadCsv(`${safeFilename(course.course_code)}-attendance.csv`, [header, ...body]);
    } catch {
      setExportError("We couldn't prepare the export. Check your connection and try again.");
    }
    setExporting(false);
  }

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-10">
        <Link to="/lecturer" className="text-[15px] font-semibold text-[#0B5F58] hover:underline">
          ← My courses
        </Link>
        {children}
      </main>
    </div>
  );

  if (status === "loading") {
    return shell(
      <div role="status" aria-label="Loading course" className="mt-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-gray-200" />
        <div className="mt-3 h-4 w-40 rounded bg-gray-200" />
        <div className="mt-8 h-64 rounded-2xl bg-white" />
      </div>
    );
  }

  if (status === "notfound") {
    return shell(
      <div className="mt-6 rounded-2xl bg-white px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Course not found</h1>
        <p className="mt-2 text-base text-gray-600">
          It may have been removed, or it belongs to another account.
        </p>
      </div>
    );
  }

  if (status === "error" || !course) {
    return shell(
      <div role="alert" className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center">
        <p className="text-base text-gray-700">
          Couldn't load this course. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="h-12 rounded-xl border-[1.5px] border-[#0B5F58] px-5 text-base font-semibold text-[#0B5F58] hover:bg-[#F3F6F5]"
        >
          Retry
        </button>
      </div>
    );
  }

  const tabClass = (t: Tab) =>
    "border-b-[3px] py-3 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] " +
    (tab === t ? "border-[#0B5F58] text-[#0B5F58]" : "border-transparent text-gray-600 hover:text-gray-900");

  return shell(
    <>
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">{course.course_title}</h1>
          <p className="mt-1 text-base text-gray-600">
            {course.course_code} · {students.length} {students.length === 1 ? "student" : "students"} enrolled
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border-[1.5px] border-dashed border-[#0B5F58] bg-white px-4 py-2">
            <div className="text-[13px] text-gray-600">Join code</div>
            <div className="font-mono text-[22px] font-bold tracking-widest text-gray-900">
              {course.join_code}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void copyCode()}
            aria-live="polite"
            className="h-12 min-w-[112px] rounded-xl border-[1.5px] border-[#0B5F58] bg-white px-5 text-base font-semibold text-[#0B5F58] hover:bg-[#F3F6F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2"
          >
            {copied === "done" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy code"}
          </button>
          <button
            type="button"
            onClick={onStartClick}
            className="h-12 rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2"
          >
            {activeSession ? "Resume session" : "Start attendance"}
          </button>
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white px-5 pb-4 sm:px-7">
        <div role="tablist" className="flex gap-7 border-b border-gray-200">
          <button role="tab" aria-selected={tab === "sessions"} onClick={() => setTab("sessions")} className={tabClass("sessions")}>
            Sessions
          </button>
          <button role="tab" aria-selected={tab === "students"} onClick={() => setTab("students")} className={tabClass("students")}>
            Students
          </button>
        </div>

        {tab === "sessions" &&
          (sessions.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <h2 className="text-xl font-bold text-gray-900">No sessions yet</h2>
              <p className="mx-auto mt-2 max-w-sm text-base text-gray-600">
                Press Start attendance when class begins and name it, e.g. Week 1. Each session will be
                listed here with who attended.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <p className="text-[15px] text-gray-600">Select a session to see who attended and who didn't.</p>
                <button
                  type="button"
                  onClick={() => void exportAll()}
                  disabled={exporting}
                  className="h-11 rounded-[10px] border-[1.5px] border-[#0B5F58] px-4 text-[15px] font-semibold text-[#0B5F58] hover:bg-[#F3F6F5] disabled:opacity-60"
                >
                  {exporting ? "Preparing…" : "Export all sessions (CSV)"}
                </button>
              </div>
              {exportError && (
                <p role="alert" className="mb-3 rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800">
                  {exportError}
                </p>
              )}
              <ul>
                {sessions.map((s) => {
                  const attendedCount = s.attendance?.[0]?.count ?? 0;
                  const eligible = students.filter((st) => wasEligible(st.enrolled_at, s.end_time)).length;
                  const total = Math.max(eligible, attendedCount);
                  const target =
                    s.status === "active"
                      ? `/lecturer/courses/${course.id}/sessions/${s.id}`
                      : `/lecturer/courses/${course.id}/sessions/${s.id}/report`;
                  return (
                    <li key={s.id} className="border-b border-gray-100 last:border-0">
                      <Link
                        to={target}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-4 hover:bg-[#F3F6F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58]"
                      >
                        <div>
                          <div className="text-lg font-semibold text-gray-900">{sessionLabel(s)}</div>
                          <div className="text-[15px] text-gray-600">{formatDateTime(s.start_time)}</div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right text-base text-gray-800">
                            <span className="font-bold">{attendedCount}</span> of {total} attended
                          </div>
                          <span
                            className={
                              "rounded-full px-2.5 py-1 text-sm font-semibold " +
                              (s.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700")
                            }
                          >
                            {s.status === "active" ? "Active" : "Closed"}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          ))}

        {tab === "students" &&
          (students.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <h2 className="text-xl font-bold text-gray-900">No students yet</h2>
              <p className="mx-auto mt-2 max-w-sm text-base text-gray-600">
                Share the join code <span className="font-mono font-bold">{course.join_code}</span> with your
                class. Students appear here once they join.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {["Name", "Matric no.", "Attendance", "Joined"].map((h) => (
                      <th key={h} className="border-b border-gray-200 px-2 py-2.5 text-sm font-semibold text-gray-600">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-2 py-3.5 text-base text-gray-900">{s.profiles?.full_name ?? "Unknown"}</td>
                      <td className="px-2 py-3.5 text-base text-gray-600">{s.profiles?.student_id ?? "—"}</td>
                      <td className="px-2 py-3.5">
                        <RateCell stat={summary[s.student_id]} />
                      </td>
                      <td className="px-2 py-3.5 text-base text-gray-600">{formatDate(s.enrolled_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>

      {naming && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="name-title" className="w-full max-w-sm rounded-2xl bg-white p-6">
            <h2 id="name-title" className="text-xl font-bold text-gray-900">
              Name this session
            </h2>
            <p className="mt-1 text-base text-gray-600">
              Pick a name so you can find it later, such as Week 1.
            </p>
            <form onSubmit={startSession} noValidate className="mt-5 flex flex-col gap-4">
              {startError && (
                <p role="alert" className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800">
                  {startError}
                </p>
              )}
              <TextField
                id="sessionName"
                label="Session name"
                maxLength={60}
                autoFocus
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                error={nameError}
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setNaming(false)}
                  className="h-12 flex-1 rounded-xl border-[1.5px] border-gray-400 text-base font-semibold text-gray-800 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={starting}
                  className="h-12 flex-1 rounded-xl bg-[#0B5F58] text-base font-semibold text-white hover:bg-[#094C47] disabled:opacity-60"
                >
                  {starting ? "Starting…" : "Start"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}