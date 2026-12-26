import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { ATTENDANCE_THRESHOLD } from "../constants/constant";
import AppHeader from "../AppHeader";

interface ClassRow {
  session_id: string;
  name: string | null;
  start_time: string;
  attended: boolean;
  marked_at: string | null;
}

type Status = "loading" | "ready" | "notfound" | "error";

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const formatDay = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(iso));

export default function StudentCoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [status, setStatus] = useState<Status>("loading");
  const [course, setCourse] = useState<{ course_title: string; course_code: string } | null>(null);
  const [rows, setRows] = useState<ClassRow[]>([]);

  const load = useCallback(async () => {
    if (!courseId) return;
    setStatus("loading");
    const [c, att] = await Promise.all([
      supabase.from("courses").select("course_title, course_code").eq("id", courseId).maybeSingle(),
      supabase.rpc("my_course_attendance", { p_course_id: courseId }),
    ]);
    if (c.error || att.error) {
      setStatus("error");
      return;
    }
    if (!c.data) {
      setStatus("notfound");
      return;
    }
    setCourse(c.data);
    setRows((att.data ?? []) as ClassRow[]);
    setStatus("ready");
  }, [courseId]);

  useEffect(() => {
    document.title = "Course attendance | AttendEase";
    void load();
  }, [load]);

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link to="/student" className="text-[15px] font-semibold text-[#0B5F58] hover:underline">
          ← My courses
        </Link>
        {children}
      </main>
    </div>
  );

  if (status === "loading") {
    return shell(
      <div role="status" aria-label="Loading" className="mt-6 animate-pulse">
        <div className="h-8 w-56 rounded bg-gray-200" />
        <div className="mt-6 h-48 rounded-2xl bg-white" />
      </div>
    );
  }
  if (status === "notfound") {
    return shell(
      <div className="mt-6 rounded-2xl bg-white px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Course not found</h1>
        <p className="mt-2 text-base text-gray-600">You may not be enrolled in this course.</p>
      </div>
    );
  }
  if (status === "error" || !course) {
    return shell(
      <div role="alert" className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center">
        <p className="text-base text-gray-700">Couldn't load your attendance. Check your data and try again.</p>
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

  const held = rows.length;
  const attended = rows.filter((r) => r.attended).length;
  const pct = held > 0 ? Math.round((attended / held) * 100) : 0;
  const ok = pct >= ATTENDANCE_THRESHOLD;

  return shell(
    <>
      <h1 className="mt-4 text-[28px] font-bold text-gray-900">{course.course_title}</h1>
      <p className="mt-1 text-base text-gray-600">{course.course_code}</p>

      {held > 0 && (
        <div className="mt-5 rounded-2xl bg-white p-6">
          <div className="flex items-end justify-between gap-3">
            <div className={"text-[56px] font-bold leading-none " + (ok ? "text-[#0B5F58]" : "text-amber-800")}>
              {pct}%
            </div>
            <span
              className={
                "rounded-full px-3 py-1.5 text-[15px] font-semibold " +
                (ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")
              }
            >
              {ok ? "On track" : `Below ${ATTENDANCE_THRESHOLD}%`}
            </span>
          </div>
          <p className="mt-3 text-base text-gray-700">
            You attended {attended} of {held} {held === 1 ? "class" : "classes"}.
          </p>
          <div
            className="mt-3 h-2.5 rounded-md bg-gray-200"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Attendance"
          >
            <div className={"h-2.5 rounded-md " + (ok ? "bg-[#0B5F58]" : "bg-amber-700")} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-3 text-sm text-gray-600">
            The expected minimum is {ATTENDANCE_THRESHOLD}%. Only classes that have ended are counted.
          </p>
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-white px-5 py-2 sm:px-7">
        {held === 0 ? (
          <div className="px-4 py-14 text-center">
            <h2 className="text-xl font-bold text-gray-900">No classes recorded yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-base text-gray-600">
              Your attendance will appear here after your lecturer closes a session.
            </p>
          </div>
        ) : (
          <ul>
            {rows.map((r) => (
              <li
                key={r.session_id}
                className="flex items-center justify-between gap-3 border-b border-gray-100 py-4 last:border-0"
              >
                <div>
                  <div className="text-base font-semibold text-gray-900">
                    {r.name || `Class on ${formatDay(r.start_time)}`}
                  </div>
                  <div className="text-sm text-gray-600">
                    {r.attended && r.marked_at
                      ? `Marked ${formatDateTime(r.marked_at)}`
                      : formatDateTime(r.start_time)}
                  </div>
                </div>
                <span
                  className={
                    "rounded-full px-2.5 py-1 text-sm font-semibold " +
                    (r.attended ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900")
                  }
                >
                  {r.attended ? "Present" : "Absent"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}