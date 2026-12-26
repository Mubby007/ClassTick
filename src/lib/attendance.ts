import { supabase } from "./supabase";

export interface AttendanceRow {
  session_id: string;
  student_id: string;
  marked_at: string;
}

// Supabase returns at most 1000 rows per request, so read in pages.
export async function fetchAttendance(sessionIds: string[]): Promise<AttendanceRow[]> {
  if (sessionIds.length === 0) return [];
  const rows: AttendanceRow[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from("attendance")
      .select("session_id, student_id, marked_at")
      .in("session_id", sessionIds)
      .order("id")
      .range(from, from + size - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as AttendanceRow[]));
    if (!data || data.length < size) break;
  }
  return rows;
}

// A student only counts as absent from sessions that happened after they joined.
export function wasEligible(enrolledAt: string, sessionEnd: string | null): boolean {
  const end = sessionEnd ? new Date(sessionEnd).getTime() : Date.now();
  return new Date(enrolledAt).getTime() <= end;
}