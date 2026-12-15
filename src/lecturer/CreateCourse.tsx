import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AppHeader from "../AppHeader";
import TextField from "../auth/TextField";

export default function CreateCoursePage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [titleError, setTitleError] = useState<string | undefined>();
  const [codeError, setCodeError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Create course | AttendEase";
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setFormError(null);

    const cleanTitle = title.trim();
    // "csc  301" -> "CSC 301"
    const cleanCode = code.trim().replace(/\s+/g, " ").toUpperCase();

    const tErr = cleanTitle ? undefined : "Enter the course title.";
    const cErr = cleanCode ? undefined : "Enter the course code.";
    setTitleError(tErr);
    setCodeError(cErr);
    if (tErr || cErr) return;

    setLoading(true);
    try {
      // lecturer_id and join_code are filled in by the database.
      const { data, error } = await supabase
        .from("courses")
        .insert({ course_title: cleanTitle, course_code: cleanCode })
        .select("id")
        .single();

      if (error || !data) {
        if (error?.code === "23505") {
          setCodeError("You already have a course with this code.");
        } else {
          setFormError("We couldn't create the course. Try again in a moment.");
        }
        setLoading(false);
        return;
      }

      navigate(`/lecturer/courses/${data.id}`, { replace: true });
    } catch {
      setFormError("Can't connect. Check your data and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        <Link
          to="/lecturer"
          className="text-[15px] font-semibold text-[#0B5F58] hover:underline"
        >
          ← My courses
        </Link>

        <div className="mt-4 rounded-2xl bg-white px-6 py-8 sm:px-8">
          <h1 className="text-[28px] font-bold text-gray-900">Create course</h1>
          <p className="mt-1.5 text-base text-gray-600">
            Students will join with a join code we create for you.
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
              id="title"
              label="Course title"
              placeholder="e.g. Operating Systems"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              error={titleError}
            />

            <TextField
              id="code"
              label="Course code"
              placeholder="e.g. CSC 301"
              maxLength={20}
              autoCapitalize="characters"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              error={codeError}
            />

            <button
              type="submit"
              disabled={loading}
              className="h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating…" : "Create course"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}