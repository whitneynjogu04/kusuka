// after redirection, create a Stripe checkout sessions for a booking's deposit and
// fee. it runs on the server to allow the secret key to stay secret
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { bookingId, origin } = await req.json();

    // Who is asking? (uses the student's own login)
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization") ?? "" },
        },
      },
    );
    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) return json({ error: "Please sign in again." }, 401);

    // Read the booking with server permissions, and check it belongs to this student
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: booking } = await admin
      .from("bookings")
      .select("id, client_id, deposit_cents, booking_fee_cents, paid_at")
      .eq("id", bookingId)
      .single();
    if (!booking || booking.client_id !== user.id)
      return json({ error: "Booking not found." }, 404);
    if (booking.paid_at)
      return json({ error: "This booking is already paid." }, 400);

    const items = [
      { name: "Braider deposit", amount: booking.deposit_cents ?? 0 },
      { name: "Kusuka booking fee", amount: booking.booking_fee_cents ?? 400 },
    ].filter((i) => i.amount > 0);

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: items.map((i) => ({
        price_data: {
          currency: "usd",
          product_data: { name: i.name },
          unit_amount: i.amount,
        },
        quantity: 1,
      })),
      success_url: `${origin}/bookings/${booking.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/bookings/${booking.id}?cancelled=1`,
      metadata: { booking_id: booking.id },
    });

    await admin
      .from("bookings")
      .update({ stripe_session_id: session.id })
      .eq("id", booking.id);
    return json({ url: session.url });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
