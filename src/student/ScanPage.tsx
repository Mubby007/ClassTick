import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import QrScanner from "qr-scanner";

type CameraState = "starting" | "scanning" | "denied" | "nocamera" | "error";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Accepts the attendance link shown by the lecturer and returns its token.
function extractToken(data: string): string | null {
  try {
    const url = new URL(data);
    if (url.pathname !== "/attend") return null;
    const token = url.searchParams.get("token");
    return token && UUID.test(token) ? token : null;
  } catch {
    return null;
  }
}

export default function ScanPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>("starting");
  const [hint, setHint] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    document.title = "Scan QR code | AttendEase";
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let handled = false;
    setCamera("starting");

    const scanner = new QrScanner(
      video,
      (result) => {
        if (handled) return;
        const token = extractToken(result.data);
        if (!token) {
          setHint("That isn't an AttendEase attendance code. Try the one on the lecturer's screen.");
          return;
        }
        handled = true;
        scanner.stop();
        navigate(`/attend?token=${encodeURIComponent(token)}`, { replace: true });
      },
      {
        preferredCamera: "environment",
        returnDetailedScanResult: true,
        highlightScanRegion: true,
        highlightCodeOutline: true,
        maxScansPerSecond: 10,
      }
    );

    scanner
      .start()
      .then(() => {
        if (!cancelled) setCamera("scanning");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = String(err);
        if (/NotAllowed|Permission|denied/i.test(msg)) setCamera("denied");
        else if (/NotFound|not found|No camera/i.test(msg)) setCamera("nocamera");
        else setCamera("error");
      });

    return () => {
      cancelled = true;
      scanner.destroy();
    };
  }, [attempt, navigate]);

  const failed = camera === "denied" || camera === "nocamera" || camera === "error";

  const messages: Record<"denied" | "nocamera" | "error", { title: string; body: string }> = {
    denied: {
      title: "Camera access is blocked",
      body: "Allow camera access for this site in your browser settings, then tap Try again.",
    },
    nocamera: {
      title: "No camera found",
      body: "This device has no camera we can use. Scan the code with your phone's camera app instead.",
    },
    error: {
      title: "Couldn't start the camera",
      body: "Close other apps that may be using the camera, or open this page in Chrome or Safari, then try again.",
    },
  };

  return (
    <main className="flex min-h-screen flex-col bg-gray-950 text-white">
      <div className="flex h-16 items-center justify-between px-4">
        <Link
          to="/student"
          className="flex h-11 items-center rounded-[10px] px-3 text-base font-semibold hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          ← Cancel
        </Link>
        <span className="text-base font-semibold">Scan QR code</span>
        <span className="w-[88px]" aria-hidden="true" />
      </div>

      <div className="relative mx-auto w-full max-w-lg flex-1">
        <video
          ref={videoRef}
          playsInline
          muted
          className={"h-full max-h-[calc(100vh-200px)] w-full object-cover " + (failed ? "invisible" : "")}
        />

        {camera === "starting" && (
          <p role="status" className="absolute inset-0 flex items-center justify-center text-lg">
            Starting camera…
          </p>
        )}

        {failed && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <h1 className="text-2xl font-bold">{messages[camera as "denied" | "nocamera" | "error"].title}</h1>
            <p className="text-base text-gray-300">
              {messages[camera as "denied" | "nocamera" | "error"].body}
            </p>
            {camera !== "nocamera" && (
              <button
                type="button"
                onClick={() => setAttempt((a) => a + 1)}
                className="h-12 rounded-xl bg-white px-6 text-base font-semibold text-gray-900 hover:bg-gray-200"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      <div className="px-6 pb-8 pt-4 text-center" aria-live="polite">
        {hint ? (
          <p className="text-base font-medium text-amber-300">{hint}</p>
        ) : (
          <p className="text-base text-gray-300">
            Point your camera at the QR code on the lecturer's screen.
          </p>
        )}
      </div>
    </main>
  );
}