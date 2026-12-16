import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";
import { useAuth } from "../AuthContent";

interface EnrolledCourse {
  id: string;
  enrolled_at: string;
  courses: { id: string; course_title: string; course_code: string } | null;
}

type Status = "loading" | "ready" | "error";

const primaryLink =
  "inline-flex h-12 items-center justify-center rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white " +
  "transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 " +
  "focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2";

const secondaryLink =
  "inline-flex h-12 items-center justify-center rounded-xl border-[1.5px] border-[#0B5F58] bg-white px-5 text-base font-semibold " +
  "text-[#0B5F58] hover:bg-[#F3F6F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2";

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(iso));

export default function StudentDashboard() {
  const [items, setItems] = useState<EnrolledCourse[]>([]);
  const { session } = useAuth();
  const userId = session?.user.id;
  const [matricMissing, setMatricMissing] = useState(false);
  const [status, setStatus] = useState<Status>("loading");

  const load = useCallback(async () => {
    setStatus("loading");
    const [enrol, profile] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, enrolled_at, courses(id, course_title, course_code)")
        .order("enrolled_at", { ascending: false }),
      supabase.from("profiles").select("student_id").eq("id", userId ?? "").maybeSingle(),
    ]);
    const { data, error } = enrol;
    setMatricMissing(!profile.error && !profile.data?.student_id);

    if (error) {
      setStatus("error");
      return;
    }
    setItems((data ?? []) as unknown as EnrolledCourse[]);
    setStatus("ready");
  }, [userId]);

  useEffect(() => {
    document.title = "My courses | AttendEase";
    void load();
  }, [load]);

  return (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-[28px] font-bold text-gray-900">My courses</h1>
          {status === "ready" && items.length > 0 && (
            <Link to="/student/join" className={secondaryLink}>
              Join a course
            </Link>
          )}
        </div>

        {status === "ready" && items.length > 0 && (
          <Link to="/student/scan" className={`${primaryLink} mt-5 w-full`}>
            Mark attendance
          </Link>
        )}

        {matricMissing && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-amber-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] font-medium text-amber-900">
              Add your matric number so your lecturer can identify you.
            </p>
            <Link to="/student/profile" className="text-[15px] font-semibold text-[#0B5F58] underline">
              Add matric number
            </Link>
          </div>
        )}

        <div className="mt-6">
          {status === "loading" && (
            <div role="status" aria-label="Loading courses" className="flex flex-col gap-3.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[92px] animate-pulse rounded-2xl border border-gray-200 bg-white" />
              ))}
            </div>
          )}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center">
              <p className="text-base text-gray-700">
                Couldn't load your courses. Check your data and try again.
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="h-12 rounded-xl border-[1.5px] border-[#0B5F58] px-5 text-base font-semibold text-[#0B5F58] hover:bg-[#F3F6F5]"
              >
                Retry
              </button>
            </div>
          )}

          {status === "ready" && items.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-6 py-16 text-center">
              <div className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-emerald-100">
                <svg
                  aria-hidden="true"
                  width="44"
                  height="44"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0B5F58"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5" />
                </svg>
              </div>
              <h2 className="mt-2 text-[26px] font-bold text-gray-900">Join your first course</h2>
              <p className="max-w-sm text-base text-gray-600">
                Enter the join code from your lecturer to see your courses and attendance.
              </p>
              <Link to="/student/join" className={`${primaryLink} mt-2 h-[52px] w-full max-w-xs`}>
                Join a course
              </Link>
            </div>
          )}

          {status === "ready" && items.length > 0 && (
            <ul className="flex flex-col gap-3.5">
              {items.map((item) =>
                item.courses ? (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-gray-200 bg-white p-5"
                  >
                    <div className="text-base font-semibold text-gray-900">
                      {item.courses.course_code}
                    </div>
                    <div className="text-[15px] text-gray-600">{item.courses.course_title}</div>
                    <div className="mt-3 text-sm text-gray-600">
                      Joined {formatDate(item.enrolled_at)}
                    </div>
                  </li>
                ) : null
              )}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}