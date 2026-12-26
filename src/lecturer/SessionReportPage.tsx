import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { fetchAttendance, wasEligible } from "../lib/attendance";
import { downloadCsv, safeFilename } from "../lib/csv";
import AppHeader from "../AppHeader";

interface SessionInfo {
  id: string;
  name: string | null;
  start_time: string;
  end_time: string | null;
  status: "active" | "closed";
  courses: { course_title: string; course_code: string } | null;
}

interface ReportRow {
  studentId: string;
  name: string;
  matric: string;
  present: boolean;
  markedAt: string | null;
}

type Status = "loading" | "ready" | "notfound" | "error";
type Filter = "all" | "present" | "absent";

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const formatDay = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(iso));

export default function SessionReportPage() {
  const { courseId, sessionId } = useParams<{ courseId: string; sessionId: string }>();

  const [status, setStatus] = useState<Status>("loading");
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId || !sessionId) return;
    setStatus("loading");
    try {
      const [s, enr, att] = await Promise.all([
        supabase
          .from("sessions")
          .select("id, name, start_time, end_time, status, courses(course_title, course_code)")
          .eq("id", sessionId)
          .eq("course_id", courseId)
          .maybeSingle(),
        supabase
          .from("enrollments")
          .select("student_id, enrolled_at, profiles:student_id(full_name, student_id)")
          .eq("course_id", courseId),
        fetchAttendance([sessionId]),
      ]);
      if (s.error || enr.error) {
        setStatus("error");
        return;
      }
      if (!s.data) {
        setStatus("notfound");
        return;
      }
      const info = s.data as unknown as SessionInfo;
      const marked = new Map(att.map((a) => [a.student_id, a.marked_at]));

      const list: ReportRow[] = [];
      for (const e of (enr.data ?? []) as unknown as {
        student_id: string;
        enrolled_at: string;
        profiles: { full_name: string; student_id: string | null } | null;
      }[]) {
        const markedAt = marked.get(e.student_id) ?? null;
        if (!markedAt && !wasEligible(e.enrolled_at, info.end_time)) continue;
        list.push({
          studentId: e.student_id,
          name: e.profiles?.full_name || "Unknown",
          matric: e.profiles?.student_id ?? "",
          present: markedAt !== null,
          markedAt,
        });
      }
      setSession(info);
      setRows(list);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [courseId, sessionId]);

  useEffect(() => {
    document.title = "Attendance report | AttendEase";
    void load();
  }, [load]);

  const presentCount = rows.filter((r) => r.present).length;
  const total = rows.length;
  const pct = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  const visible = useMemo(() => {
    const filtered = rows.filter((r) =>
      filter === "all" ? true : filter === "present" ? r.present : !r.present
    );
    return [...filtered].sort((a, b) =>
      filter === "present" && a.markedAt && b.markedAt
        ? a.markedAt.localeCompare(b.markedAt)
        : a.name.localeCompare(b.name)
    );
  }, [rows, filter]);

  const title = session?.name || (session ? `Session on ${formatDay(session.start_time)}` : "");

  async function saveName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session) return;
    const next = nameDraft.trim();
    if (next.length > 60) {
      setRenameError("Keep the name under 60 characters.");
      return;
    }
    const { error } = await supabase
      .from("sessions")
      .update({ name: next || null })
      .eq("id", session.id);
    if (error) {
      setRenameError("We couldn't save the name. Try again.");
      return;
    }
    setSession({ ...session, name: next || null });
    setRenaming(false);
    setRenameError(null);
  }

  function exportCsv() {
    if (!session) return;
    const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    downloadCsv(`${safeFilename(`${session.courses?.course_code ?? "course"}-${title}`)}.csv`, [
      ["Name", "Matric no.", "Status", "Time marked"],
      ...sorted.map((r) => [
        r.name,
        r.matric,
        r.present ? "Present" : "Absent",
        r.markedAt ? formatDateTime(r.markedAt) : "",
      ]),
    ]);
  }

  const back = (
    <Link
      to={`/lecturer/courses/${courseId}`}
      className="text-[15px] font-semibold text-[#0B5F58] hover:underline"
    >
      ← Back to course
    </Link>
  );
  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-10">
        {back}
        {children}
      </main>
    </div>
  );

  if (status === "loading") {
    return shell(
      <div role="status" aria-label="Loading report" className="mt-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-gray-200" />
        <div className="mt-6 h-72 rounded-2xl bg-white" />
      </div>
    );
  }
  if (status === "notfound") {
    return shell(
      <div className="mt-6 rounded-2xl bg-white px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Session not found</h1>
      </div>
    );
  }
  if (status === "error" || !session) {
    return shell(
      <div role="alert" className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center">
        <p className="text-base text-gray-700">Couldn't load this report. Check your connection.</p>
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

  const chip = (f: Filter, label: string, n: number) => (
    <button
      key={f}
      type="button"
      aria-pressed={filter === f}
      onClick={() => setFilter(f)}
      className={
        "h-10 rounded-full px-4 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] " +
        (filter === f ? "bg-[#0B5F58] text-white" : "bg-gray-100 text-gray-800 hover:bg-gray-200")
      }
    >
      {label} ({n})
    </button>
  );

  return shell(
    <>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[15px] text-gray-600">
            {session.courses?.course_code} · {session.courses?.course_title}
          </p>
          {renaming ? (
            <form onSubmit={saveName} className="mt-1 flex flex-wrap items-center gap-2">
              <label htmlFor="rename" className="sr-only">
                Session name
              </label>
              <input
                id="rename"
                autoFocus
                value={nameDraft}
                maxLength={60}
                onChange={(e) => setNameDraft(e.target.value)}
                className="h-12 rounded-[10px] border-[1.5px] border-gray-500 px-3.5 text-lg focus:border-[#0B5F58] focus:outline-none focus:ring-2 focus:ring-[#0B5F58]/30"
              />
              <button type="submit" className="h-12 rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white hover:bg-[#094C47]">
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenaming(false);
                  setRenameError(null);
                }}
                className="h-12 rounded-xl px-4 text-base font-semibold text-gray-700 hover:bg-gray-100"
              >
                Cancel
              </button>
              {renameError && (
                <p role="alert" className="w-full text-[15px] font-medium text-red-800">
                  {renameError}
                </p>
              )}
            </form>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">{title}</h1>
              <button
                type="button"
                onClick={() => {
                  setNameDraft(session.name ?? "");
                  setRenaming(true);
                }}
                className="rounded-lg px-2 py-1 text-[15px] font-semibold text-[#0B5F58] hover:bg-white"
              >
                Rename
              </button>
            </div>
          )}
          <p className="mt-1 text-base text-gray-600">{formatDateTime(session.start_time)}</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="h-12 rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2"
        >
          Export CSV
        </button>
      </div>

      {session.status === "active" && (
        <p className="mt-4 rounded-[10px] bg-emerald-50 px-4 py-3 text-[15px] font-medium text-emerald-900">
          This session is still open, so these numbers can change.{" "}
          <Link
            to={`/lecturer/courses/${courseId}/sessions/${session.id}`}
            className="font-semibold underline"
          >
            Go to live session
          </Link>
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-5">
          <div className="text-[15px] text-gray-600">Attended</div>
          <div className="text-[40px] font-bold leading-tight text-[#0B5F58]">{presentCount}</div>
        </div>
        <div className="rounded-2xl bg-white p-5">
          <div className="text-[15px] text-gray-600">Did not attend</div>
          <div className="text-[40px] font-bold leading-tight text-gray-900">{total - presentCount}</div>
        </div>
        <div className="rounded-2xl bg-white p-5">
          <div className="text-[15px] text-gray-600">Attendance rate</div>
          <div className="text-[40px] font-bold leading-tight text-gray-900">{pct}%</div>
        </div>
      </div>
      <p className="mt-3 text-base text-gray-700">
        A total of <strong>{presentCount}</strong> of {total} {total === 1 ? "student" : "students"} attended{" "}
        {title}.
      </p>

      <div className="mt-5 rounded-2xl bg-white px-5 pb-4 pt-5 sm:px-7">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter students">
          {chip("all", "Everyone", total)}
          {chip("present", "Attended", presentCount)}
          {chip("absent", "Did not attend", total - presentCount)}
        </div>

        {visible.length === 0 ? (
          <p className="px-2 py-12 text-center text-base text-gray-600">
            {total === 0 ? "No students were enrolled for this session." : "No students in this group."}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {["Name", "Matric no.", "Status", "Time marked"].map((h) => (
                    <th key={h} className="border-b border-gray-200 px-2 py-2.5 text-sm font-semibold text-gray-600">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.studentId} className="border-b border-gray-100 last:border-0">
                    <td className="px-2 py-3.5 text-base text-gray-900">{r.name}</td>
                    <td className="px-2 py-3.5 text-base text-gray-600">{r.matric || "—"}</td>
                    <td className="px-2 py-3.5">
                      <span
                        className={
                          "rounded-full px-2.5 py-1 text-sm font-semibold " +
                          (r.present ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")
                        }
                      >
                        {r.present ? "Present" : "Absent"}
                      </span>
                    </td>
                    <td className="px-2 py-3.5 text-base text-gray-600">
                      {r.markedAt ? formatTime(r.markedAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}