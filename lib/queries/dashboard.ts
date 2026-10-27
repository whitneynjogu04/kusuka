import type { SupabaseClient } from "@supabase/supabase-js";

export type BraiderBooking = {
  id: string;
  start_at: string;
  status: "requested" | "confirmed" | "completed" | "cancelled" | "no_show";
  location_type: "braider" | "client" | "campus_spot";
  quoted_price_cents: number;
  final_price_cents: number | null;
  paid_at: string | null;
  services: { style: string; size: string | null; length: string | null; hair_included: boolean } | null;
  client: { full_name: string; hair_texture: string | null } | null;
};

// All of this braider's bookings (the database only returns their own).
export async function getBraiderBookings(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, start_at, status, location_type, quoted_price_cents, final_price_cents, paid_at, services(style, size, length, hair_included), client:profiles!bookings_client_id_fkey(full_name, hair_texture)",
    )
    .eq("braider_id", braiderId)
    .order("start_at");
  if (error) throw error;
  return (data ?? []) as unknown as BraiderBooking[];
}

export async function setBookingStatus(supabase: SupabaseClient, bookingId: string, status: "confirmed" | "cancelled") {
  const { error } = await supabase.from("bookings").update({ status }).eq("id", bookingId);
  if (error) throw error;
}

// Marking complete records the final price (for the quote-vs-final metric)
// and unlocks the client's verified review.
export async function completeBooking(supabase: SupabaseClient, bookingId: string, finalPriceCents: number) {
  const { error } = await supabase
    .from("bookings")
    .update({ status: "completed", final_price_cents: finalPriceCents })
    .eq("id", bookingId);
  if (error) throw error;
}

export async function getAverageRating(supabase: SupabaseClient, braiderId: string) {
  const { data } = await supabase.from("reviews").select("rating").eq("braider_id", braiderId);
  if (!data || data.length === 0) return null;
  return Math.round((data.reduce((sum, r) => sum + r.rating, 0) / data.length) * 10) / 10;
}
