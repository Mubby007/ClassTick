import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";

interface SessionInfo {
  id: string;
  course_id: string;
  token: string;
  status: "active" | "closed";
  start_time: string;
  courses: { course_title: string; course_code: string } | null;
}

interface PresentRow {
  id: string;
  marked_at: string;
  profiles: { full_name: string; student_id: string | null } | null;
}

type Status = "loading" | "ready" | "notfound" | "error";

const POLL_MS = 4000;

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export default function LiveSessionPage() {
  const { courseId, sessionId } = useParams<{ courseId: string; sessionId: string }>();

  const [status, setStatus] = useState<Status>("loading");
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [present, setPresent] = useState<PresentRow[]>([]);
  const [enrolled, setEnrolled] = useState(0);
  const [confirmClose, setConfirmClose] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const refreshAttendance = useCallback(async () => {
    if (!sessionId) return;
    const { data } = await supabase
      .from("attendance")
      .select("id, marked_at, profiles:student_id(full_name, student_id)")
      .eq("session_id", sessionId)
      .order("marked_at", { ascending: false });
    if (data) setPresent(data as unknown as PresentRow[]);
  }, [sessionId]);

  const load = useCallback(async () => {
    if (!sessionId || !courseId) return;
    setStatus("loading");
    const [s, enr] = await Promise.all([
      supabase
        .from("sessions")
        .select("id, course_id, token, status, start_time, courses(course_title, course_code)")
        .eq("id", sessionId)
        .eq("course_id", courseId)
        .maybeSingle(),
      supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("course_id", courseId),
    ]);
    if (s.error) {
      setStatus("error");
      return;
    }
    if (!s.data) {
      setStatus("notfound");
      return;
    }
    setSession(s.data as unknown as SessionInfo);
    setEnrolled(enr.count ?? 0);
    await refreshAttendance();
    setStatus("ready");
  }, [sessionId, courseId, refreshAttendance]);

  useEffect(() => {
    document.title = "Live session | AttendEase";
    void load();
  }, [load]);

  // Check for new check-ins every few seconds while the session is open.
  const isActive = session?.status === "active";
  useEffect(() => {
    if (!isActive) return;
    const timer = window.setInterval(() => void refreshAttendance(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [isActive, refreshAttendance]);

  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  async function closeSession() {
    if (!session || closing) return;
    setClosing(true);
    setCloseError(null);
    const { error } = await supabase
      .from("sessions")
      .update({ status: "closed", end_time: new Date().toISOString() })
      .eq("id", session.id)
      .eq("status", "active");
    if (error) {
      setCloseError("We couldn't close the session. Try again.");
      setClosing(false);
      return;
    }
    await refreshAttendance();
    setSession({ ...session, status: "closed" });
    setConfirmClose(false);
    setClosing(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void panelRef.current?.requestFullscreen?.();
  }

  const attendUrl = session ? `${window.location.origin}/attend?token=${session.token}` : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(attendUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      /* clipboard blocked: ignore */
    }
  }

  const backLink = (
    <Link
      to={courseId ? `/lecturer/courses/${courseId}` : "/lecturer"}
      className="text-[15px] font-semibold text-[#0B5F58] hover:underline"
    >
      ← Back to course
    </Link>
  );

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-10">
        {backLink}
        {children}
      </main>
    </div>
  );

  if (status === "loading") {
    return shell(
      <div role="status" aria-label="Loading session" className="mt-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-gray-200" />
        <div className="mt-6 h-96 rounded-2xl bg-white" />
      </div>
    );
  }

  if (status === "notfound") {
    return shell(
      <div className="mt-6 rounded-2xl bg-white px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Session not found</h1>
        <p className="mt-2 text-base text-gray-600">It may belong to another account.</p>
      </div>
    );
  }

  if (status === "error" || !session) {
    return shell(
      <div role="alert" className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-16 text-center">
        <p className="text-base text-gray-700">Couldn't load this session. Check your connection.</p>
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

  const course = session.courses;
  const pct = enrolled > 0 ? Math.min(100, Math.round((present.length / enrolled) * 100)) : 0;

  return shell(
    <>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">
            {course?.course_title ?? "Session"}
          </h1>
          <p className="mt-1 text-base text-gray-600">{course?.course_code}</p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={
              "rounded-full px-3.5 py-2 text-[15px] font-semibold " +
              (isActive ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-800")
            }
          >
            {isActive ? "✓ Session active" : "Session closed"}
          </span>
          {isActive && (
            <button
              type="button"
              onClick={() => setConfirmClose(true)}
              className="h-11 rounded-[10px] border-[1.5px] border-red-700 bg-white px-5 text-base font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
            >
              Close session
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
        <div
          ref={panelRef}
          className={
            "flex flex-col items-center justify-center gap-5 rounded-2xl bg-white px-6 py-10 text-center " +
            (isFull ? "min-h-screen rounded-none" : "")
          }
        >
          {isActive ? (
            <>
              <div
                className="rounded-2xl border-2 border-gray-200 p-3"
                style={{ width: isFull ? "min(70vh, 70vw)" : 340, maxWidth: "100%" }}
              >
                <QRCodeSVG
                  value={attendUrl}
                  size={512}
                  level="M"
                  marginSize={2}
                  bgColor="#FFFFFF"
                  fgColor="#111827"
                  title="Attendance QR code"
                  style={{ width: "100%", height: "auto", display: "block" }}
                />
              </div>
              <h2 className="text-[28px] font-bold text-gray-900 sm:text-[32px]">
                Scan to mark attendance
              </h2>
              <p className="text-[17px] text-gray-600">
                Open your phone camera and point it at this code
              </p>
              {isFull && (
                <p className="text-2xl font-bold text-[#0B5F58]">
                  {present.length} present
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="h-11 rounded-[10px] border-[1.5px] border-[#0B5F58] px-4 text-[15px] font-semibold text-[#0B5F58] hover:bg-[#F3F6F5]"
                >
                  {isFull ? "Exit full screen" : "Full screen"}
                </button>
                {!isFull && (
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    aria-live="polite"
                    className="h-11 rounded-[10px] px-4 text-[15px] font-semibold text-[#0B5F58] hover:bg-[#F3F6F5]"
                  >
                    {linkCopied ? "Link copied" : "Copy attendance link"}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 className="text-[28px] font-bold text-gray-900">This session has ended</h2>
              <p className="max-w-sm text-base text-gray-600">
                The QR code no longer works. Students can't mark attendance for this session.
              </p>
              {backLink}
            </>
          )}
        </div>

        {!isFull && (
          <div className="rounded-2xl bg-white p-7">
            <div className="text-[15px] font-semibold text-gray-600">Present now</div>
            <div className="text-[72px] font-bold leading-none text-[#0B5F58]" aria-live="polite">
              {present.length}
            </div>
            <div className="mt-2 text-base text-gray-600">
              of {enrolled} enrolled {enrolled === 1 ? "student" : "students"}
            </div>
            <div
              className="mt-4 h-2.5 rounded-md bg-gray-200"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Attendance"
            >
              <div className="h-2.5 rounded-md bg-[#0B5F58]" style={{ width: `${pct}%` }} />
            </div>

            <h3 className="mt-7 text-[15px] font-semibold text-gray-900">Checked in</h3>
            {present.length === 0 ? (
              <p className="mt-3 text-[15px] text-gray-600">
                No one yet. Students appear here as they scan.
              </p>
            ) : (
              <ul className="mt-1 max-h-[360px] overflow-y-auto">
                {present.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 border-b border-gray-100 py-3 last:border-0">
                    <div>
                      <div className="text-base text-gray-900">{p.profiles?.full_name ?? "Unknown"}</div>
                      {p.profiles?.student_id && (
                        <div className="text-sm text-gray-600">{p.profiles.student_id}</div>
                      )}
                    </div>
                    <span className="shrink-0 text-[15px] text-gray-600">{formatTime(p.marked_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {confirmClose && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="close-title" className="w-full max-w-sm rounded-2xl bg-white p-6">
            <h2 id="close-title" className="text-xl font-bold text-gray-900">
              Close this session?
            </h2>
            <p className="mt-2 text-base text-gray-600">
              {present.length} {present.length === 1 ? "student has" : "students have"} checked in.
              Once closed, no one else can mark attendance.
            </p>
            {closeError && (
              <p role="alert" className="mt-3 text-[15px] font-medium text-red-800">
                {closeError}
              </p>
            )}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmClose(false);
                  setCloseError(null);
                }}
                className="h-12 flex-1 rounded-xl border-[1.5px] border-gray-400 text-base font-semibold text-gray-800 hover:bg-gray-50"
              >
                Keep open
              </button>
              <button
                type="button"
                onClick={() => void closeSession()}
                disabled={closing}
                className="h-12 flex-1 rounded-xl bg-red-700 text-base font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {closing ? "Closing…" : "Close session"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
