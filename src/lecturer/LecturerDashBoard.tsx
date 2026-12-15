import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";

interface CourseRow {
  id: string;
  course_title: string;
  course_code: string;
  join_code: string;
  enrollments: { count: number }[];
}

type Status = "loading" | "ready" | "error";

const primaryLink =
  "inline-flex h-12 items-center justify-center rounded-xl bg-[#0B5F58] px-5 text-base font-semibold text-white " +
  "transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 " +
  "focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2";

function CourseCard({ course }: { course: CourseRow }) {
  const students = course.enrollments?.[0]?.count ?? 0;
  return (
    <Link
      to={`/lecturer/courses/${course.id}`}
      className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58]"
    >
      <div>
        <div className="text-base font-semibold text-gray-900">{course.course_code}</div>
        <div className="text-[15px] text-gray-600">{course.course_title}</div>
      </div>
      <div className="flex items-end justify-between">
        <div className="text-[15px] text-gray-600">
          {students} {students === 1 ? "student" : "students"}
        </div>
        <div className="text-right">
          <div className="text-xs text-gray-600">Join code</div>
          <div className="font-mono text-base font-bold tracking-widest text-gray-900">
            {course.join_code}
          </div>
        </div>
      </div>
    </Link>
  );
}

function SkeletonCard() {
  return (
    <div className="h-[130px] animate-pulse rounded-2xl border border-gray-200 bg-white p-5">
      <div className="h-4 w-20 rounded bg-gray-200" />
      <div className="mt-3 h-4 w-40 rounded bg-gray-200" />
    </div>
  );
}

export default function LecturerDashboard() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [status, setStatus] = useState<Status>("loading");

  const load = useCallback(async () => {
    setStatus("loading");
    const { data, error } = await supabase
      .from("courses")
      .select("id, course_title, course_code, join_code, enrollments(count)")
      .order("created_at", { ascending: false });

    if (error) {
      setStatus("error");
      return;
    }
    setCourses((data ?? []) as CourseRow[]);
    setStatus("ready");
  }, []);

  useEffect(() => {
    document.title = "My courses | AttendEase";
    void load();
  }, [load]);

  return (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">My courses</h1>
          {status === "ready" && courses.length > 0 && (
            <Link to="/lecturer/courses/new" className={primaryLink}>
              Create course
            </Link>
          )}
        </div>

        <div className="mt-6">
          {status === "loading" && (
            <div
              role="status"
              aria-label="Loading courses"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {status === "error" && (
            <div
              role="alert"
              className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center"
            >
              <p className="text-base text-gray-700">
                Couldn't load your courses. Check your connection and try again.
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

          {status === "ready" && courses.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-6 py-20 text-center">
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
              <h2 className="mt-2 text-2xl font-bold text-gray-900">Create your first course</h2>
              <p className="max-w-sm text-base text-gray-600">
                Add a course to get a join code your students can use to enrol.
              </p>
              <Link to="/lecturer/courses/new" className={`${primaryLink} mt-2`}>
                Create course
              </Link>
            </div>
          )}

          {status === "ready" && courses.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}