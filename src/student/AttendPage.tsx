import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";


function Logo() {
  return (
    <div className="flex items-center gap-2 text-xl font-bold text-[#0B5F58]">
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      AttendEase
    </div>
  );
}

type Outcome =
  | "success"
  | "already_marked"
  | "not_enrolled"
  | "closed"
  | "invalid"
  | "forbidden";

interface Result {
  status: Outcome;
  course_title?: string;
  course_code?: string;
  marked_at?: string;
}

type View = { kind: "loading" } | { kind: "network" } | { kind: "result"; result: Result };

const CHECK = "M5 12.5l4.5 4.5L19 7.5";
const INFO = "M12 8v5M12 16.5v.5M3 12a9 9 0 1018 0 9 9 0 00-18 0";
const CROSS = "M6 6l12 12M18 6L6 18";
const CLOCK = "M12 7v5l3 2M3 12a9 9 0 1018 0 9 9 0 00-18 0";
const QR = "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3M21 14v7h-4";
const WIFI = "M2 9a15 15 0 0120 0M5.5 12.5a10 10 0 0113 0M9 16a5 5 0 016 0M12 19.5v.1M4 4l16 16";

const btn =
  "flex h-[52px] w-full items-center justify-center rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white " +
  "hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2";

const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

function Screen(props: {
  path: string;
  bg: string;
  stroke: string;
  title: string;
  body: string;
  details?: ReactNode;
  action: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center bg-white px-6 py-8 text-center">
      <Logo />
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5" role="status" aria-live="polite">
        <div className={`flex h-[104px] w-[104px] items-center justify-center rounded-full ${props.bg}`}>
          <svg
            aria-hidden="true"
            width="52"
            height="52"
            viewBox="0 0 24 24"
            fill="none"
            stroke={props.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={props.path} />
          </svg>
        </div>
        <h1 className="mt-2 text-[26px] font-bold text-gray-900">{props.title}</h1>
        <p className="text-base text-gray-600">{props.body}</p>
        {props.details}
      </div>
      <div className="w-full">{props.action}</div>
    </main>
  );
}

export default function AttendPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [view, setView] = useState<View>({ kind: "loading" });
  const started = useRef(false);

  const mark = useCallback(async () => {
    setView({ kind: "loading" });
    if (!token) {
      setView({ kind: "result", result: { status: "invalid" } });
      return;
    }
    try {
      const { data, error } = await supabase.rpc("mark_attendance", { p_token: token });
      if (error || !data) {
        setView({ kind: "network" });
        return;
      }
      setView({ kind: "result", result: data as Result });
    } catch {
      setView({ kind: "network" });
    }
  }, [token]);

  useEffect(() => {
    document.title = "Mark attendance | AttendEase";
    // Guard so a double render can't record the scan twice and show "already marked".
    if (started.current) return;
    started.current = true;
    void mark();
  }, [mark]);

  const dashboard = (
    <Link to="/student" className={btn}>
      Go to dashboard
    </Link>
  );

  if (view.kind === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center bg-white px-6 text-center">
        <p role="status" className="text-lg text-gray-700">
          Recording your attendance…
        </p>
      </main>
    );
  }

  if (view.kind === "network") {
    return (
      <Screen
        path={WIFI}
        bg="bg-gray-200"
        stroke="#374151"
        title="Can't connect"
        body="Check your data or Wi-Fi, then try again. Your attendance has not been recorded yet."
        action={
          <button type="button" onClick={() => void mark()} className={btn}>
            Retry
          </button>
        }
      />
    );
  }

  const r = view.result;
  const course = r.course_title ? (
    <div className="mt-2 w-full rounded-2xl bg-[#F3F6F5] px-5 py-4 text-left">
      <div className="text-base font-semibold text-gray-900">
        {r.course_code} · {r.course_title}
      </div>
      {r.marked_at && <div className="mt-1 text-[15px] text-gray-600">{formatWhen(r.marked_at)}</div>}
    </div>
  ) : null;

  switch (r.status) {
    case "success":
      return (
        <Screen
          path={CHECK}
          bg="bg-[#0B5F58]"
          stroke="#FFFFFF"
          title="Attendance recorded"
          body="You're marked present. You can close this page."
          details={course}
          action={dashboard}
        />
      );
    case "already_marked":
      return (
        <Screen
          path={INFO}
          bg="bg-blue-100"
          stroke="#1E40AF"
          title="Already marked"
          body="You've already marked attendance for this session."
          details={course}
          action={dashboard}
        />
      );
    case "not_enrolled":
      return (
        <Screen
          path={CROSS}
          bg="bg-amber-100"
          stroke="#92400E"
          title="You're not enrolled"
          body="Join this course with the code from your lecturer, then scan again."
          details={course}
          action={
            <Link to="/student/join" className={btn}>
              Join course
            </Link>
          }
        />
      );
    case "closed":
      return (
        <Screen
          path={CLOCK}
          bg="bg-gray-200"
          stroke="#374151"
          title="This session has ended"
          body="Attendance is closed. Please speak to your lecturer."
          details={course}
          action={dashboard}
        />
      );
    default:
      return (
        <Screen
          path={QR}
          bg="bg-red-100"
          stroke="#B91C1C"
          title="This QR code isn't valid"
          body="Ask your lecturer to show the code again, then scan it."
          action={dashboard}
        />
      );
  }
}