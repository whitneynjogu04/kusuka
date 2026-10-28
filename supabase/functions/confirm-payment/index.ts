// Supabase Edge Function: after Stripe redirects back, asks Stripe directly
// whether the session was paid, then marks the booking paid. The browser
// can't fake this, because only this server function can update payments.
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
    const { bookingId, sessionId } = await req.json();

    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Please sign in again." }, 401);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: booking } = await admin
      .from("bookings")
      .select("id, client_id, stripe_session_id, paid_at")
      .eq("id", bookingId)
      .single();
    if (!booking || booking.client_id !== user.id || booking.stripe_session_id !== sessionId) {
      return json({ error: "Booking not found." }, 404);
    }
    if (booking.paid_at) return json({ paid: true });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") return json({ paid: false });

    await admin
      .from("bookings")
      .update({ paid_at: new Date().toISOString(), stripe_payment_id: String(session.payment_intent ?? session.id) })
      .eq("id", booking.id);
    return json({ paid: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
