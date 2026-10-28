"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { braiderName, getMyBookings, hasReview, STATUS_LABEL, type MyBooking } from "@/lib/queries/myBookings";

function when(iso: string) {
  return new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// A student's bookings, newest first.
export default function MyBookingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [bookings, setBookings] = useState<MyBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return router.replace("/login");
        setBookings(await getMyBookings(supabase, data.user.id));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your bookings."));
  }, [supabase, router]);

  const visible = (bookings ?? []).filter((b) => b.paid_at || b.status !== "requested");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-6 pb-12 pt-10">
      <Link href="/home" className="text-sm text-cocoa underline underline-offset-4">Back</Link>
      <h1 className="font-display font-soft text-3xl font-semibold">My bookings</h1>
      {error && <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">{error}</p>}
      {bookings === null && !error && <p className="text-mocha">Loading…</p>}
      {bookings && visible.length === 0 && (
        <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">
          No bookings yet. <Link href="/search" className="underline underline-offset-4">Find a braider</Link>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {visible.map((b) => (
          <li key={b.id}>
            <Link href={`/bookings/${b.id}`} className="flex flex-col gap-1 rounded-xl border-[1.5px] border-sand bg-card p-4 hover:bg-latte/40">
              <span className="font-semibold">{b.services?.style ?? "Braids"} with {braiderName(b)}</span>
              <span className="text-sm text-mocha">{when(b.start_at)}</span>
              <span className="mt-1 flex flex-wrap gap-2">
                <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">{STATUS_LABEL[b.status]}</span>
                {b.status === "completed" && !hasReview(b) && (
                  <span className="rounded-full bg-cinnamon px-2.5 py-1 text-xs font-semibold text-white">Leave a review</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
