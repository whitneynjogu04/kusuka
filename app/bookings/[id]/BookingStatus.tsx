"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { confirmPayment } from "@/lib/queries/bookings";
import { getBraiderContact } from "@/lib/queries/braiders";
import {
  braiderName,
  cancelBooking,
  getMyBooking,
  hasReview,
  STATUS_LABEL,
  type MyBooking,
} from "@/lib/queries/myBookings";
import { downloadCalendarInvite } from "@/lib/calendar";
import { money } from "@/lib/format";
import { Sparkle } from "@/components/decor";

const WHERE = {
  braider: "At the braider's place",
  client: "Comes to you",
  campus_spot: "Campus meeting spot",
};

function when(iso: string) {
  return new Date(iso).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-mocha">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

// Shows one booking. When Stripe sends the student back, it also confirms the payment.
export default function BookingStatus({
  bookingId,
  sessionId,
  cancelled,
}: {
  bookingId: string;
  sessionId: string | null;
  cancelled: boolean;
}) {
  const [supabase] = useState(() => createClient());
  const returningFromStripe = Boolean(sessionId) && !cancelled;

  const [booking, setBooking] = useState<MyBooking | null>(null);
  const [paymentCheck, setPaymentCheck] = useState<
    "checking" | "paid" | "unpaid" | null
  >(returningFromStripe ? "checking" : null);
  const [phone, setPhone] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Load the booking itself
  useEffect(() => {
    let alive = true;
    getMyBooking(supabase, bookingId)
      .then((b) => {
        if (alive) setBooking(b);
      })
      .catch((err) => {
        if (alive)
          setError(
            err instanceof Error ? err.message : "Couldn't load this booking.",
          );
      });
    return () => {
      alive = false;
    };
  }, [supabase, bookingId]);

  // Coming back from Stripe: check the payment with the server
  useEffect(() => {
    if (!returningFromStripe || !sessionId) return;
    let alive = true;
    confirmPayment(supabase, bookingId, sessionId)
      .then(async (ok) => {
        if (!alive) return;
        setPaymentCheck(ok ? "paid" : "unpaid");
        if (ok) {
          const fresh = await getMyBooking(supabase, bookingId);
          if (alive) setBooking(fresh);
        }
      })
      .catch((err) => {
        if (!alive) return;
        setError(
          err instanceof Error ? err.message : "Couldn't check the payment.",
        );
        setPaymentCheck("unpaid");
      });
    return () => {
      alive = false;
    };
  }, [supabase, bookingId, sessionId, returningFromStripe]);

  // Once accepted, show the braider's number (the database only returns it for paid, accepted bookings)
  const status = booking?.status;
  const braiderId = booking?.braider_id;
  useEffect(() => {
    if (status !== "confirmed" || !braiderId) return;
    let alive = true;
    getBraiderContact(supabase, braiderId).then((p) => {
      if (alive) setPhone(p);
    });
    return () => {
      alive = false;
    };
  }, [supabase, status, braiderId]);

  async function onCancel() {
    if (
      !window.confirm("Cancel this booking? Refunds follow the 48-hour rule.")
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const result = await cancelBooking(supabase, bookingId);
      setMessage(
        result.refundCents > 0
          ? `Cancelled. Refund: ${money(result.refundCents)}.`
          : "Cancelled. No refund was issued.",
      );
      setBooking(await getMyBooking(supabase, bookingId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn't cancel. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (paymentCheck === "checking") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-espresso text-latte">
        Checking your payment…
      </main>
    );
  }

  if (paymentCheck === "unpaid") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display font-soft text-3xl font-semibold">
          Payment not completed
        </h1>
        <p className="max-w-xs text-mocha">
          {error ?? "Your booking isn't confirmed. You weren't charged."}
        </p>
        <Link
          href="/search"
          className="min-h-11 text-cocoa underline underline-offset-4"
        >
          Back to search
        </Link>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6 text-mocha">
        {error ?? "Loading…"}
      </main>
    );
  }

  const title = `${booking.services?.style ?? "Braids"} with ${braiderName(booking)}`;
  const canCancel =
    booking.status === "requested" || booking.status === "confirmed";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-6 pb-12 pt-10">
      <Link
        href="/bookings"
        className="text-sm text-cocoa underline underline-offset-4"
      >
        All my bookings
      </Link>

      {paymentCheck === "paid" && (
        <div className="flex items-center gap-2 rounded-xl bg-latte px-4 py-3 text-cocoa">
          <Sparkle size={18} />
          Deposit paid. Waiting for {braiderName(booking)} to accept.
        </div>
      )}

      <h1 className="font-display font-soft text-3xl font-semibold">{title}</h1>

      <dl className="flex flex-col gap-3 rounded-xl border-[1.5px] border-sand bg-card p-4 text-sm">
        <Row label="When" value={when(booking.start_at)} />
        <Row label="Where" value={WHERE[booking.location_type]} />
        <Row label="Status" value={STATUS_LABEL[booking.status]} />
        <Row
          label="Deposit"
          value={`${money(booking.deposit_cents ?? 0)}${booking.paid_at ? " paid" : " due"}`}
        />
        <Row
          label="Booking fee"
          value={money(booking.booking_fee_cents ?? 0)}
        />
      </dl>

      {booking.status === "confirmed" && phone && (
        <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
          Text {braiderName(booking)}:{" "}
          <span className="font-semibold">{phone}</span>
        </p>
      )}

      {booking.status === "confirmed" && (
        <button
          type="button"
          onClick={() =>
            downloadCalendarInvite({
              id: booking.id,
              title,
              start: booking.start_at,
              minutes: booking.services?.duration_min ?? 60,
              details: `Location: ${WHERE[booking.location_type]}`,
            })
          }
          className="min-h-13 rounded-xl bg-cinnamon font-semibold text-white"
        >
          Add to calendar
        </button>
      )}

      {booking.status === "completed" && !hasReview(booking) && (
        <Link
          href={`/bookings/${booking.id}/review`}
          className="flex min-h-13 items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
        >
          Leave a review
        </Link>
      )}

      {canCancel && (
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="min-h-13 rounded-xl border-2 border-ink bg-card font-semibold disabled:opacity-60"
        >
          {busy ? "Cancelling…" : "Cancel booking"}
        </button>
      )}

      {message && <p className="text-sm text-cocoa">{message}</p>}
      {error && (
        <p role="alert" className="text-sm text-cocoa">
          {error}
        </p>
      )}
    </main>
  );
}
