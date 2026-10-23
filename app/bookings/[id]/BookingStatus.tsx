"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { confirmPayment } from "@/lib/queries/bookings";
import { Sparkle } from "@/components/decor";

// Where Stripe sends the student back. The server checks the payment with Stripe.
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
  const [state, setState] = useState<"checking" | "paid" | "unpaid">(
    cancelled || !sessionId ? "unpaid" : "checking",
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId || cancelled) return;
    confirmPayment(supabase, bookingId, sessionId)
      .then((paid) => setState(paid ? "paid" : "unpaid"))
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Couldn't check the payment.",
        );
        setState("unpaid");
      });
  }, [supabase, bookingId, sessionId, cancelled]);

  if (state === "checking") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-espresso text-latte">
        Checking your payment…
      </main>
    );
  }

  if (state === "paid") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-espresso px-6 text-center text-cream">
        <Sparkle size={28} className="text-latte" />
        <h1 className="font-display text-4xl italic">Request sent</h1>
        <p className="max-w-xs text-latte">
          Your deposit is paid. Once the braider accepts, you&apos;ll see their
          number here to text them.
        </p>
        <Link
          href="/home"
          className="mt-4 min-h-11 underline underline-offset-4"
        >
          Back to home
        </Link>
      </main>
    );
  }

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
