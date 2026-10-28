import type { SupabaseClient } from "@supabase/supabase-js";
import { BOOKING_FEE_CENTS } from "@/lib/format";

export type LocationType = "braider" | "client" | "campus_spot";

// Creates the booking as "requested". The price is the quote from the style builder.
export async function createBooking(
  supabase: SupabaseClient,
  input: {
    clientId: string;
    braiderId: string;
    serviceId: string;
    startAt: string;
    locationType: LocationType;
    quotedPriceCents: number;
    depositCents: number;
    searchStartedAt: string | null;
  },
) {
  const { data, error } = await supabase
    .from("bookings")
    .insert({
      client_id: input.clientId,
      braider_id: input.braiderId,
      service_id: input.serviceId,
      start_at: input.startAt,
      location_type: input.locationType,
      status: "requested",
      quoted_price_cents: input.quotedPriceCents,
      deposit_cents: input.depositCents,
      booking_fee_cents: BOOKING_FEE_CENTS,
      search_started_at: input.searchStartedAt,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

// Asks the server for a Stripe Checkout link (deposit + $4 fee) and returns it.
export async function startCheckout(supabase: SupabaseClient, bookingId: string) {
  const { data, error } = await supabase.functions.invoke("create-checkout", {
    body: { bookingId, origin: window.location.origin },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.url as string;
}

// After Stripe sends the student back, the server checks the payment and marks it paid.
export async function confirmPayment(supabase: SupabaseClient, bookingId: string, sessionId: string) {
  const { data, error } = await supabase.functions.invoke("confirm-payment", {
    body: { bookingId, sessionId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return Boolean(data.paid);
}

export async function getBooking(supabase: SupabaseClient, bookingId: string) {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, start_at, status, location_type, quoted_price_cents, deposit_cents, booking_fee_cents, paid_at, services(style, size, length), braider_id")
    .eq("id", bookingId)
    .single();
  if (error) throw error;
  return data;
}
