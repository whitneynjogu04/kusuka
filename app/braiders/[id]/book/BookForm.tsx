"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { BraiderHours } from "@/components/BraiderHours";
import { getService, type Service } from "@/lib/queries/services";
import {
  createBooking,
  startCheckout,
  type LocationType,
} from "@/lib/queries/bookings";
import { takeSearchStart } from "@/lib/queries/search";
import { BOOKING_FEE_CENTS, hours, money } from "@/lib/format";
import { Button, Field } from "@/components/ui";
const LOCATIONS: { value: LocationType; label: string }[] = [
  { value: "braider", label: "At the braider's" },
  { value: "client", label: "Braider comes to me" },
  { value: "campus_spot", label: "Campus meeting spot" },
];
function minStart() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
export default function BookForm({
  braiderId,
  serviceId,
}: {
  braiderId: string;
  serviceId: string | null;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [startAt, setStartAt] = useState("");
  const [location, setLocation] = useState<LocationType>("braider");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login");
      setUser(data.user);
      if (serviceId) {
        try {
          setService(await getService(supabase, serviceId));
        } catch {
          setError("That service couldn't be found.");
        }
      }
    });
  }, [supabase, router, serviceId]);

  async function handlePay() {
    if (!user || !service) return;
    setBusy(true);
    setError(null);
    try {
      const bookingId = await createBooking(supabase, {
        clientId: user.id,
        braiderId,
        serviceId: service.id,
        startAt: new Date(startAt).toISOString(),
        locationType: location,
        quotedPriceCents: service.price_cents,
        depositCents: service.deposit_cents,
        searchStartedAt: takeSearchStart(),
      });
      const url = await startCheckout(supabase, bookingId);
      window.location.href = url; // Stripe Checkout (test mode)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ?? "Booking didn't go through. Try again.",
      );
      setBusy(false);
    }
  }

  if (!service) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center text-mocha">
        <p>{error ?? "Loading…"}</p>
        <Link
          href={`/braiders/${braiderId}/quote`}
          className="text-cocoa underline underline-offset-4"
        >
          Back to the style builder
        </Link>
      </main>
    );
  }

  const dueNow = service.deposit_cents + BOOKING_FEE_CENTS;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-12 pt-10">
      <Link
        href={`/braiders/${braiderId}/quote`}
        className="text-sm text-cocoa underline underline-offset-4"
      >
        Back
      </Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">
        Confirm and pay
      </h1>

      <div className="rounded-xl border-[1.5px] border-sand bg-card p-4">
        <p className="font-semibold">{service.style}</p>
        <p className="text-sm text-mocha">
          {service.size} · {service.length} ·{" "}
          {service.hair_included ? "hair provided" : "bring your own hair"} ·{" "}
          {hours(service.duration_min)}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handlePay();
        }}
        className="flex flex-col gap-5"
      >
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-mocha">When this braider works</p>
          <BraiderHours supabase={supabase} braiderId={braiderId} compact />
        </div>

        <Field label="Date and time" htmlFor="start">
          <input
            id="start"
            type="datetime-local"
            required
            min={minStart()}
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            className="min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px]"
          />
        </Field>

        <Field label="Where">
          <div className="flex flex-col gap-2">
            {LOCATIONS.map((l) => (
              <label
                key={l.value}
                className="flex min-h-12 items-center gap-3 rounded-xl border-[1.5px] border-sand bg-card px-4 text-[15px]"
              >
                <input
                  type="radio"
                  name="location"
                  checked={location === l.value}
                  onChange={() => setLocation(l.value)}
                  className="h-5 w-5 accent-cinnamon"
                />
                {l.label}
              </label>
            ))}
          </div>
        </Field>

        <div className="flex flex-col gap-2 rounded-xl border-[1.5px] border-sand bg-card p-4 text-[15px]">
          <Row label="Style price" value={money(service.price_cents)} />
          <Row
            label="Deposit (counts toward price)"
            value={money(service.deposit_cents)}
          />
          <Row label="Kusuka booking fee" value={money(BOOKING_FEE_CENTS)} />
          <div className="my-1 h-px bg-sand" />
          <Row label="Due now" value={money(dueNow)} bold />
          <Row
            label="Pay the braider on the day"
            value={money(service.price_cents - service.deposit_cents)}
            muted
          />
        </div>

        <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
          Free to cancel or reschedule up to 48 hours before. After that, your
          deposit goes to the braider and the booking fee isn&apos;t refunded.
        </p>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={busy}>
          {busy ? "Opening secure payment…" : `Pay ${money(dueNow)} and book`}
        </Button>
      </form>
    </main>
  );
}

function Row({
  label,
  value,
  bold = false,
  muted = false,
}: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-3 ${bold ? "text-lg font-bold" : ""} ${muted ? "text-sm text-mocha" : ""}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
