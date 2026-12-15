import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";
import TextField from "../auth/TextField";

export default function JoinCoursePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Join a course | AttendEase";
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setFormError(null);

    if (code.length !== 6) {
      setCodeError("Enter the 6-character code from your lecturer.");
      return;
    }
    setCodeError(undefined);
    setLoading(true);

    try {
      const { error } = await supabase.rpc("join_course", { p_join_code: code });

      if (error) {
        if (error.code === "P0002") {
          setCodeError("We couldn't find that code. Check it with your lecturer.");
        } else if (error.code === "42501") {
          setFormError("Only student accounts can join courses.");
        } else {
          setFormError("We couldn't add you to the course. Try again in a moment.");
        }
        setLoading(false);
        return;
      }

      navigate("/student", { replace: true });
    } catch {
      setFormError("Can't connect. Check your data and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <Link to="/student" className="text-[15px] font-semibold text-[#0B5F58] hover:underline">
          ← My courses
        </Link>

        <div className="mt-4 rounded-2xl bg-white px-6 py-8 sm:px-8">
          <h1 className="text-[28px] font-bold text-gray-900">Join a course</h1>
          <p className="mt-1.5 text-base text-gray-600">
            Enter the join code your lecturer gave you.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
            {formError && (
              <p
                role="alert"
                className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800"
              >
                {formError}
              </p>
            )}

            <TextField
              id="code"
              label="Join code"
              placeholder="e.g. K7M4QX"
              maxLength={6}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
              error={codeError}
            />

            <button
              type="submit"
              disabled={loading || code.length === 0}
              className="h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Joining…" : "Join course"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}