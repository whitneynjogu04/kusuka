import type { SupabaseClient } from "@supabase/supabase-js";

export type MyBooking = {
  id: string;
  start_at: string;
  status: "requested" | "confirmed" | "completed" | "cancelled" | "no_show";
  location_type: "braider" | "client" | "campus_spot";
  quoted_price_cents: number;
  deposit_cents: number | null;
  booking_fee_cents: number | null;
  paid_at: string | null;
  braider_id: string;
  services: { style: string; size: string | null; length: string | null; duration_min: number } | null;
  braider: { profile: { full_name: string } | null } | null;
  reviews: { id: string }[] | { id: string } | null;
};

export function hasReview(b: MyBooking) {
  return Array.isArray(b.reviews) ? b.reviews.length > 0 : Boolean(b.reviews);
}

const FIELDS =
  "id, start_at, status, location_type, quoted_price_cents, deposit_cents, booking_fee_cents, paid_at, braider_id, services(style, size, length, duration_min), braider:braiders(profile:profiles(full_name)), reviews(id)";

// A student's own bookings (the database only returns theirs).
export async function getMyBookings(supabase: SupabaseClient, clientId: string) {
  const { data, error } = await supabase.from("bookings").select(FIELDS).eq("client_id", clientId).order("start_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as MyBooking[];
}

export async function getMyBooking(supabase: SupabaseClient, bookingId: string) {
  const { data, error } = await supabase.from("bookings").select(FIELDS).eq("id", bookingId).single();
  if (error) throw error;
  return data as unknown as MyBooking;
}

// Cancels through the server function, which applies the 48-hour rule and refunds.
export async function cancelBooking(supabase: SupabaseClient, bookingId: string) {
  const { data, error } = await supabase.functions.invoke("cancel-booking", { body: { bookingId } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as { cancelled: boolean; refundCents: number };
}

export const STATUS_LABEL: Record<MyBooking["status"], string> = {
  requested: "Waiting for the braider",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "Missed",
};

export function braiderName(b: MyBooking) {
  return b.braider?.profile?.full_name ?? "your braider";
}
