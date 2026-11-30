"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ClientNav } from "@/components/AppNav";
import {
  braiderName,
  getMyBookings,
  hasReview,
  STATUS_LABEL,
  type MyBooking,
} from "@/lib/queries/myBookings";

type Tab = "upcoming" | "waiting" | "past";

function when(iso: string) {
  return new Date(iso).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function BookingCard({ b }: { b: MyBooking }) {
  return (
    <li>
      <Link
        href={`/bookings/${b.id}`}
        className="flex flex-col gap-1 rounded-xl border-[1.5px] border-sand bg-card p-4 hover:bg-latte/40"
      >
        <span className="font-semibold">
          {b.services?.style ?? "Braids"} with {braiderName(b)}
        </span>
        <span className="text-sm text-mocha">{when(b.start_at)}</span>
        <span className="mt-1 flex flex-wrap gap-2">
          <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
            {STATUS_LABEL[b.status]}
          </span>
          {b.status === "completed" && !hasReview(b) && (
            <span className="rounded-full bg-cinnamon px-2.5 py-1 text-xs font-semibold text-white">
              Leave a review
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

// A student's bookings: the next appointment, then tabs for upcoming, waiting and past.
export default function MyBookingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [bookings, setBookings] = useState<MyBooking[] | null>(null);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return router.replace("/login");
        setBookings(await getMyBookings(supabase, data.user.id));
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Couldn't load your bookings."),
      );
  }, [supabase, router]);

  const all = bookings ?? [];
  const byStart = (a: MyBooking, b: MyBooking) =>
    new Date(a.start_at).getTime() - new Date(b.start_at).getTime();

  // Unpaid requests stay hidden
  const paid = all.filter((b) => b.paid_at || b.status !== "requested");
  const upcoming = paid.filter((b) => b.status === "confirmed").sort(byStart);
  const waiting = all.filter((b) => b.status === "requested" && b.paid_at).sort(byStart);
  const past = paid
    .filter((b) => ["completed", "cancelled", "no_show"].includes(b.status))
    .sort((a, b) => byStart(b, a));

  const next = upcoming[0];
  const shown = tab === "upcoming" ? upcoming : tab === "waiting" ? waiting : past;
  const emptyText: Record<Tab, string> = {
    upcoming: "Nothing booked yet.",
    waiting: "No requests waiting on a braider.",
    past: "No past bookings.",
  };
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "upcoming", label: "Upcoming", count: upcoming.length },
    { key: "waiting", label: "Waiting", count: waiting.length },
    { key: "past", label: "Past", count: past.length },
  ];

  return (
    <>
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-6 pb-28 pt-10">
      <Link href="/home" className="text-sm text-cocoa underline underline-offset-4">
        Back
      </Link>
      <h1 className="font-display font-soft text-3xl font-semibold">My bookings</h1>

      {error && (
        <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
          {error}
        </p>
      )}
      {bookings === null && !error && <p className="text-mocha">Loading…</p>}

      {next && (
        <Link
          href={`/bookings/${next.id}`}
          className="flex flex-col gap-1 rounded-2xl bg-espresso p-5 text-cream"
        >
          <span className="text-xs uppercase tracking-wide text-latte">Next appointment</span>
          <span className="font-display text-2xl">{when(next.start_at)}</span>
          <span className="text-latte">
            {next.services?.style ?? "Braids"} with {braiderName(next)}
          </span>
        </Link>
      )}

      {bookings && (
        <>
          <div role="tablist" className="grid grid-cols-3 gap-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`min-h-11 rounded-xl px-2 text-sm font-semibold ${
                  tab === t.key ? "bg-cinnamon text-white" : "border-[1.5px] border-sand bg-card text-cocoa"
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">
              {emptyText[tab]}{" "}
              {tab === "upcoming" && (
                <Link href="/search" className="underline underline-offset-4">
                  Find a braider
                </Link>
              )}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {shown.map((b) => (
                <BookingCard key={b.id} b={b} />
              ))}
            </ul>
          )}
        </>
      )}
    </main>
      <ClientNav />
    </>
  );
}
