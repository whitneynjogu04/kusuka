import type { SupabaseClient } from "@supabase/supabase-js";

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type DayHours = { weekday: number; open: boolean; start: string; end: string }; // "HH:MM"

export async function getHours(supabase: SupabaseClient, braiderId: string): Promise<DayHours[]> {
  const { data, error } = await supabase
    .from("availability")
    .select("weekday, start_time, end_time")
    .eq("braider_id", braiderId);
  if (error) throw error;
  const rows = (data ?? []) as { weekday: number; start_time: string; end_time: string }[];
  return DAYS.map((_, weekday) => {
    const row = rows.find((r) => r.weekday === weekday);
    return {
      weekday,
      open: Boolean(row),
      start: row ? row.start_time.slice(0, 5) : "10:00",
      end: row ? row.end_time.slice(0, 5) : "18:00",
    };
  });
}

// Replaces the weekly hours with the open days.
export async function saveHours(supabase: SupabaseClient, braiderId: string, days: DayHours[]) {
  for (const d of days) {
    if (d.open && d.start >= d.end) {
      throw new Error(`${DAYS[d.weekday]}: the end time must be after the start time.`);
    }
  }
  const { error: clearError } = await supabase.from("availability").delete().eq("braider_id", braiderId);
  if (clearError) throw clearError;
  const rows = days
    .filter((d) => d.open)
    .map((d) => ({ braider_id: braiderId, weekday: d.weekday, start_time: d.start, end_time: d.end }));
  if (rows.length > 0) {
    const { error } = await supabase.from("availability").insert(rows);
    if (error) throw error;
  }
}

export async function getBlockedDays(supabase: SupabaseClient, braiderId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("blocked_dates")
    .select("day")
    .eq("braider_id", braiderId)
    .order("day");
  if (error) throw error;
  return ((data ?? []) as { day: string }[]).map((r) => r.day);
}

export async function addBlockedDay(supabase: SupabaseClient, braiderId: string, day: string) {
  const { error } = await supabase
    .from("blocked_dates")
    .upsert({ braider_id: braiderId, day }, { onConflict: "braider_id,day", ignoreDuplicates: true });
  if (error) throw error;
}

export async function removeBlockedDay(supabase: SupabaseClient, braiderId: string, day: string) {
  const { error } = await supabase.from("blocked_dates").delete().eq("braider_id", braiderId).eq("day", day);
  if (error) throw error;
}
