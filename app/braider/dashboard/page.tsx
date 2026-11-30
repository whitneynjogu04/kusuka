"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { braiderPageRedirect, getMyBraider } from "@/lib/queries/braiders";
import {
  completeBooking,
  getAverageRating,
  getBraiderBookings,
  setBookingStatus,
  type BraiderBooking,
} from "@/lib/queries/dashboard";
import { money } from "@/lib/format";
import { Avatar } from "@/components/Avatar";
import { Blob, Sparkle, Sprig } from "@/components/decor";
import { BraiderNav } from "@/components/AppNav";
import {
  DISPUTE_MAX,
  DISPUTE_MIN,
  disputeReview,
  getBraiderReviews,
  getMyDisputes,
  type BraiderReview,
  type ReviewDispute,
} from "@/lib/queries/reviews";

type Tab = "requests" | "upcoming" | "past" | "reviews";
const WHERE = {
  braider: "At your place",
  client: "Comes to client",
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

export default function BraiderDashboard() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [braiderId, setBraiderId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [bookings, setBookings] = useState<BraiderBooking[]>([]);
  const [rating, setRating] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("requests");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [reviews, setReviews] = useState<BraiderReview[] | null>(null); // null while loading
  const [disputes, setDisputes] = useState<ReviewDispute[]>([]);

  const reload = useCallback(
    async (id: string) => {
      setBookings(await getBraiderBookings(supabase, id));
    },
    [supabase],
  );

  // Reviews and disputes load separately, so a problem here never hides the bookings.
  const reloadReviews = useCallback(
    async (id: string) => {
      setReviews(await getBraiderReviews(supabase, id).catch(() => []));
      setDisputes(await getMyDisputes(supabase, id).catch(() => []));
    },
    [supabase],
  );

  useEffect(() => {
    // allows React to perform work that interacts with things outside the rendering process.
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return router.replace("/login?as=braider");
        const away = await braiderPageRedirect(supabase, data.user.id);
        if (away) return router.replace(away); // clients go home, new braiders finish joining
        const me = await getMyBraider(supabase, data.user.id);
        if (!me) return router.replace("/braider/join");
        setBraiderId(data.user.id);
        setName(me.full_name);
        setPhotoUrl(me.profile_photo_url);
        setNow(Date.now());
        setRating(await getAverageRating(supabase, data.user.id));
        await reload(data.user.id);
        await reloadReviews(data.user.id);
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Couldn't load your bookings.",
        ),
      );
  }, [supabase, router, reload, reloadReviews]);

  const requests = bookings.filter(
    (b) => b.status === "requested" && b.paid_at,
  );
  const upcoming = bookings.filter((b) => b.status === "confirmed");
  const past = bookings.filter((b) =>
    ["completed", "cancelled", "no_show"].includes(b.status),
  );
  const nowMs = now ?? 0;
  const thisWeek =
    now === null
      ? 0
      : upcoming.filter(
          (b) => new Date(b.start_at).getTime() - nowMs < 7 * 864e5,
        ).length;
  const shown =
    tab === "requests" ? requests : tab === "upcoming" ? upcoming : tab === "past" ? past : [];
  const removedCount = disputes.filter((d) => d.status === "removed").length;

  async function act(fn: () => Promise<void>) {
    if (!braiderId) return;
    setError(null);
    try {
      await fn();
      await reload(braiderId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "That didn't save. Try again.",
      );
    }
  }

  async function shareLink() {
    if (!braiderId) return;
    await navigator.clipboard.writeText(
      `${window.location.origin}/braiders/${braiderId}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={240} className="absolute -right-28 -top-24 text-latte" />
        <Sparkle size={22} className="absolute right-40 top-4 text-cinnamon" />
        <Blob
          size={200}
          variant={1}
          className="absolute -bottom-10 -left-28 text-sand"
        />
        <Sprig
          height={110}
          leafFill="#e6d5c1"
          className="absolute bottom-24 right-3 rotate-12 text-cinnamon"
        />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pb-28 pt-8">
        <div className="flex items-center gap-3">
          <Avatar url={photoUrl} name={name} size={56} />
          <h1 className="min-w-0 flex-1 truncate font-display font-soft text-2xl font-semibold">
            Hii, {name || "…"} !
          </h1>
          <button
            type="button"
            onClick={shareLink}
            className="min-h-11 rounded-xl border-[1.5px] border-ink bg-card px-3 text-sm font-semibold"
          >
            {copied ? "Link copied" : "Share booking link"}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Requests" value={String(requests.length)} />
          <Stat label="This week" value={String(thisWeek)} />
          <Stat label="Rating" value={rating ? `★ ${rating}` : "—"} />
        </div>

        <div className="flex border-b-[1.5px] border-sand">
          {(["requests", "upcoming", "past", "reviews"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-11 flex-1 border-b-2 text-[15px] font-semibold capitalize ${tab === t ? "border-ink text-ink" : "border-transparent text-mocha"}`}
            >
              {t}
            </button>
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa"
          >
            {error}
          </p>
        )}

        {tab === "reviews" ? (
          <ReviewsList
            reviews={reviews}
            disputes={disputes}
            removedCount={removedCount}
            onDispute={async (reviewId, reason) => {
              if (!braiderId) return;
              await disputeReview(supabase, braiderId, reviewId, reason);
              await reloadReviews(braiderId);
            }}
          />
        ) : shown.length === 0 ? (
          <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">
            {tab === "requests"
              ? "No new requests yet. Share your booking link to get started."
              : tab === "upcoming"
                ? "No upcoming appointments."
                : "No past appointments yet."}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.map((b) => (
              <BookingCard
                key={b.id}
                booking={b}
                tab={tab}
                onAct={act}
                supabase={supabase}
              />
            ))}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/braider/services#portfolio"
            className="flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-ink bg-card text-sm font-semibold"
          >
            Portfolio
          </Link>
          <Link
            href={braiderId ? `/braiders/${braiderId}` : "#"}
            className="flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-ink bg-card text-sm font-semibold"
          >
            View my public profile
          </Link>
        </div>
      </main>

      <BraiderNav />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border-[1.5px] border-sand bg-card p-3">
      <span className="text-xs font-semibold text-mocha">{label}</span>
      <span className="text-xl font-bold">{value}</span>
    </div>
  );
}

function BookingCard({
  booking: b,
  tab,
  onAct,
  supabase,
}: {
  booking: BraiderBooking;
  tab: Tab;
  onAct: (fn: () => Promise<void>) => Promise<void>;
  supabase: ReturnType<typeof createClient>;
}) {
  const [finalPrice, setFinalPrice] = useState(
    String(b.quoted_price_cents / 100),
  );
  const s = b.services;
  return (
    <li className="flex flex-col gap-2.5 rounded-xl border-[1.5px] border-sand bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{b.client?.full_name ?? "Client"}</span>
        {b.client?.hair_texture && (
          <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
            {b.client.hair_texture} hair
          </span>
        )}
      </div>
      <p className="text-sm text-mocha">
        {s
          ? `${s.style} · ${s.size} · ${s.length} · ${s.hair_included ? "hair provided" : "client brings hair"}`
          : "Service"}
      </p>
      <p className="text-sm text-mocha">
        {when(b.start_at)} · {WHERE[b.location_type]}
      </p>
      <div className="flex flex-wrap gap-2">
        {b.paid_at && (
          <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
            Deposit paid
          </span>
        )}
        <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
          Quote {money(b.quoted_price_cents)}
        </span>
        {tab === "past" && (
          <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold capitalize text-cocoa">
            {b.status.replace("_", " ")}
          </span>
        )}
      </div>

      {tab === "requests" && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onAct(() => setBookingStatus(supabase, b.id, "confirmed"))
            }
            className="min-h-12 rounded-xl bg-cinnamon font-semibold text-white"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() =>
              onAct(() => setBookingStatus(supabase, b.id, "cancelled"))
            }
            className="min-h-12 rounded-xl border-[1.5px] border-ink bg-card font-semibold"
          >
            Decline
          </button>
        </div>
      )}

      {tab === "upcoming" && (
        <div className="flex items-end gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-mocha">
            Final price ($)
            <input
              type="number"
              min={0}
              value={finalPrice}
              onChange={(e) => setFinalPrice(e.target.value)}
              className="min-h-11 rounded-[10px] border-[1.5px] border-toffee bg-card px-3 text-[15px] text-ink"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              onAct(() =>
                completeBooking(
                  supabase,
                  b.id,
                  Math.round(Number(finalPrice) * 100),
                ),
              )
            }
            className="min-h-11 rounded-xl bg-cinnamon px-4 font-semibold text-white"
          >
            Mark complete
          </button>
        </div>
      )}
    </li>
  );
}

function ReviewsList({
  reviews,
  disputes,
  removedCount,
  onDispute,
}: {
  reviews: BraiderReview[] | null;
  disputes: ReviewDispute[];
  removedCount: number;
  onDispute: (reviewId: string, reason: string) => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-mocha">
        Think a review is unfair or isn&apos;t about your work? Dispute it and Kusuka will look into it.
        The review stays up while we check.
      </p>
      {removedCount > 0 && (
        <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
          {removedCount} {removedCount === 1 ? "review was" : "reviews were"} removed after your dispute.
        </p>
      )}
      {reviews === null ? (
        <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">Loading reviews…</p>
      ) : reviews.length === 0 ? (
        <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">No reviews yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reviews.map((r) => (
            <ReviewItem
              key={r.id}
              review={r}
              dispute={disputes.find((d) => d.review_id === r.id) ?? null}
              onDispute={onDispute}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewItem({
  review: r,
  dispute,
  onDispute,
}: {
  review: BraiderReview;
  dispute: ReviewDispute | null;
  onDispute: (reviewId: string, reason: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldId = `dispute-${r.id}`;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await onDispute(r.id, reason);
      setOpen(false);
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border-[1.5px] border-sand bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa" aria-label={`${r.rating} out of 5 stars`}>
          {"★".repeat(r.rating)}
        </span>
        {r.client_texture && (
          <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
            {r.client_texture} hair
          </span>
        )}
        <span className="text-xs text-mocha">
          {new Date(r.created_at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
        </span>
      </div>
      {r.comment ? <p className="text-sm text-cocoa">{r.comment}</p> : <p className="text-sm text-mocha">No comment.</p>}

      {dispute ? (
        <p className="rounded-lg bg-latte px-3 py-2 text-sm text-cocoa">
          {dispute.status === "open"
            ? "Dispute sent. Kusuka is looking into it."
            : "Kusuka reviewed your dispute and kept this review."}
          {dispute.resolution_note ? ` ${dispute.resolution_note}` : ""}
        </p>
      ) : open ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-sm font-semibold text-mocha">
            Why should Kusuka look at this review?
          </label>
          <textarea
            id={fieldId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={DISPUTE_MAX}
            rows={3}
            placeholder="For example: this client never came to the appointment."
            className="rounded-[10px] border-[1.5px] border-toffee bg-card px-3 py-2 text-[15px] focus:border-cinnamon focus:outline-none"
          />
          {error && (
            <p role="alert" className="text-sm text-cocoa">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={send}
              disabled={busy || reason.trim().length < DISPUTE_MIN}
              className="min-h-11 rounded-xl bg-cinnamon font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send dispute"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="min-h-11 rounded-xl border-[1.5px] border-ink bg-card font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="self-start text-sm font-semibold text-cocoa underline underline-offset-4"
        >
          Dispute this review
        </button>
      )}
    </li>
  );
}
