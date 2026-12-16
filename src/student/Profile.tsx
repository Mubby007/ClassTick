import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../AuthContent";
import AppHeader from "../AppHeader";
import TextField from "../auth/TextField";

type Status = "loading" | "ready" | "error";

export default function ProfilePage() {
  const { session } = useAuth();
  const userId = session?.user.id;

  const [status, setStatus] = useState<Status>("loading");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [matricError, setMatricError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "Profile | AttendEase";
    if (!userId) return;
    let active = true;

    supabase
      .from("profiles")
      .select("full_name, email, student_id")
      .eq("id", userId)
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) {
          setStatus("error");
          return;
        }
        setFullName(data.full_name ?? "");
        setEmail(data.email ?? "");
        setStudentId(data.student_id ?? "");
        setStatus("ready");
      });

    return () => {
      active = false;
    };
  }, [userId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !userId) return;
    setFormError(null);
    setSaved(false);

    const name = fullName.trim();
    const matric = studentId.trim();
    const nErr = name ? undefined : "Enter your full name.";
    const mErr = matric ? undefined : "Enter your matric number.";
    setNameError(nErr);
    setMatricError(mErr);
    if (nErr || mErr) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name, student_id: matric })
        .eq("id", userId);

      if (error) {
        if (error.code === "23505") {
          setMatricError("That matric number is already registered to another account.");
        } else {
          setFormError("We couldn't save your changes. Try again in a moment.");
        }
        setSaving(false);
        return;
      }
      setFullName(name);
      setStudentId(matric);
      setSaved(true);
    } catch {
      setFormError("Can't connect. Check your data and try again.");
    }
    setSaving(false);
  }

  return (
    <div className="min-h-screen bg-[#F3F6F5]">
      <AppHeader />
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <Link to="/student" className="text-[15px] font-semibold text-[#0B5F58] hover:underline">
          ← My courses
        </Link>

        <div className="mt-4 rounded-2xl bg-white px-6 py-8 sm:px-8">
          <h1 className="text-[28px] font-bold text-gray-900">Profile</h1>

          {status === "loading" && (
            <p role="status" className="mt-6 text-gray-600">
              Loading…
            </p>
          )}

          {status === "error" && (
            <p role="alert" className="mt-6 rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800">
              We couldn't load your profile. Refresh the page and try again.
            </p>
          )}

          {status === "ready" && (
            <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
              {formError && (
                <p role="alert" className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800">
                  {formError}
                </p>
              )}
              {saved && (
                <p role="status" className="rounded-[10px] bg-emerald-50 px-3.5 py-3 text-[15px] font-medium text-emerald-800">
                  Your profile has been saved.
                </p>
              )}

              <TextField
                id="fullName"
                label="Full name"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={nameError}
              />

              <TextField
                id="studentId"
                label="Matric number"
                placeholder="Your student ID"
                autoComplete="off"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                error={matricError}
              />

              <TextField id="email" label="Email" value={email} readOnly disabled />

              <button
                type="submit"
                disabled={saving}
                className="h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}