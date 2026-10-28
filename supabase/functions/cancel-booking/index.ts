// Supabase Edge Function: cancels a booking and refunds through Stripe (test mode).
// Rules:
//   braider declines/cancels           -> full refund (deposit + fee)
//   student cancels 48+ hours before    -> deposit refunded, $4 fee kept
//   student cancels under 48 hours      -> no refund (deposit goes to the braider)
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { bookingId } = await req.json();

    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Please sign in again." }, 401);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: b } = await admin
      .from("bookings")
      .select("id, client_id, braider_id, status, start_at, deposit_cents, booking_fee_cents, paid_at, stripe_payment_id")
      .eq("id", bookingId)
      .single();
    if (!b) return json({ error: "Booking not found." }, 404);

    const isBraider = b.braider_id === user.id;
    const isClient = b.client_id === user.id;
    if (!isBraider && !isClient) return json({ error: "Booking not found." }, 404);
    if (!["requested", "confirmed"].includes(b.status)) return json({ error: "This booking can't be cancelled." }, 400);

    const hoursBefore = (new Date(b.start_at).getTime() - Date.now()) / 3_600_000;
    let refundCents = 0;
    if (isBraider) refundCents = (b.deposit_cents ?? 0) + (b.booking_fee_cents ?? 0);
    else if (hoursBefore >= 48) refundCents = b.deposit_cents ?? 0;

    if (b.paid_at && refundCents > 0 && b.stripe_payment_id?.startsWith("pi_")) {
      const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
      await stripe.refunds.create({ payment_intent: b.stripe_payment_id, amount: refundCents });
    }

    await admin.from("bookings").update({ status: "cancelled" }).eq("id", b.id);
    return json({ cancelled: true, refundCents: b.paid_at ? refundCents : 0 });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
