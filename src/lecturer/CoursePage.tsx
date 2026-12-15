import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";

interface Course {
  id: string;
  course_title: string;
  course_code: string;
  join_code: string;
}

interface StudentRow {
  id: string;
  enrolled_at: string;
  profiles: { full_name: string; student_id: string | null } | null;
}

interface SessionRow {
  id: string;
  start_time: string;
  status: "active" | "closed";
}

type Status = "loading" | "ready" | "notfound" | "error";
type Tab = "students" | "sessions";

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso)
  );

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(iso));

export default function CoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [status, setStatus] = useState<Status>("loading");
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [tab, setTab] = useState<Tab>("students");
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    if (!courseId) return;
    setStatus("loading");

    const [c, s, sess] = await Promise.all([
      supabase
        .from("courses")
        .select("id, course_title, course_code, join_code")
        .eq("id", courseId)
        .maybeSingle(),
      supabase
        .from("enrollments")
        .select("id, enrolled_at, profiles:student_id(full_name, student_id)")
        .eq("course_id", courseId)
        .order("enrolled_at", { ascending: false }),
      supabase
        .from("sessions")
        .select("id, start_time, status")
        .eq("course_id", courseId)
        .order("start_time", { ascending: false })
        .limit(50),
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
    setSessions((sess.data ?? []) as SessionRow[]);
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

  async function startAttendance() {
    if (!course || starting) return;
    if (activeSession) {
      navigate(`/lecturer/courses/${course.id}/sessions/${activeSession.id}`);
      return;
    }
    setStarting(true);
    setStartError(null);
    const { data, error } = await supabase
      .from("sessions")
      .insert({ course_id: course.id })
      .select("id")
      .single();

    if (error || !data) {
      setStartError("We couldn't start the session. Try again in a moment.");
      setStarting(false);
      return;
    }
    navigate(`/lecturer/courses/${course.id}/sessions/${data.id}`);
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
          <h1 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">
            {course.course_title}
          </h1>
          <p className="mt-1 text-base text-gray-600">
            {course.course_code} · {students.length}{" "}
            {students.length === 1 ? "student" : "students"} enrolled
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
            onClick={() => void startAttendance()}
            disabled={starting}
            className="h-12 rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {starting ? "Starting…" : activeSession ? "Resume session" : "Start attendance"}
          </button>
        </div>
      </div>

      {startError && (
        <p role="alert" className="mt-4 rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800">
          {startError}
        </p>
      )}

      <div className="mt-6 rounded-2xl bg-white px-5 pb-4 sm:px-7">
        <div role="tablist" className="flex gap-7 border-b border-gray-200">
          <button role="tab" aria-selected={tab === "students"} onClick={() => setTab("students")} className={tabClass("students")}>
            Students
          </button>
          <button role="tab" aria-selected={tab === "sessions"} onClick={() => setTab("sessions")} className={tabClass("sessions")}>
            Sessions
          </button>
        </div>

        {tab === "students" &&
          (students.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <h2 className="text-xl font-bold text-gray-900">No students yet</h2>
              <p className="mx-auto mt-2 max-w-sm text-base text-gray-600">
                Share the join code <span className="font-mono font-bold">{course.join_code}</span>{" "}
                with your class. Students appear here once they join.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {["Name", "Matric no.", "Joined"].map((h) => (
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
                      <td className="px-2 py-3.5 text-base text-gray-600">{formatDate(s.enrolled_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {tab === "sessions" &&
          (sessions.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <h2 className="text-xl font-bold text-gray-900">No sessions yet</h2>
              <p className="mx-auto mt-2 max-w-sm text-base text-gray-600">
                Press Start attendance when class begins. Each session will be listed here.
              </p>
            </div>
          ) : (
            <ul>
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between border-b border-gray-100 px-2 py-3.5 last:border-0">
                  <span className="text-base text-gray-900">{formatDateTime(s.start_time)}</span>
                  <span
                    className={
                      "rounded-full px-2.5 py-1 text-sm font-semibold " +
                      (s.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700")
                    }
                  >
                    {s.status === "active" ? "Active" : "Closed"}
                  </span>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </>
  );
}