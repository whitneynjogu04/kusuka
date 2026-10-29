"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { durationLabel, getServices, priceLabel, type Service } from "@/lib/queries/services";
import { getPortfolio, type PortfolioItem } from "@/lib/queries/portfolio";
import { BOOKING_FEE_CENTS, money } from "@/lib/format";
import { Sparkle } from "@/components/decor";

// Service menu: pick a style to see photos, what's included, price, time and deposit.
export default function QuoteBuilder({ braiderId }: { braiderId: string }) {
  const [supabase] = useState(() => createClient());
  const [services, setServices] = useState<Service[]>([]);
  const [photos, setPhotos] = useState<PortfolioItem[]>([]);
  const [braiderName, setBraiderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getServices(supabase, braiderId),
      getPortfolio(supabase, braiderId),
      supabase.from("profiles").select("full_name").eq("id", braiderId).maybeSingle(),
    ])
      .then(([rows, pics, profile]) => {
        setServices(rows);
        setPhotos(pics);
        setBraiderName(profile.data?.full_name ?? "this braider");
        if (rows[0]) setSelectedId(rows[0].id);
      })
      .finally(() => setLoading(false));
  }, [supabase, braiderId]);

  if (loading) return <main className="flex min-h-dvh items-center justify-center text-mocha">Loading…</main>;

  const selected = services.find((s) => s.id === selectedId) ?? null;
  const selectedPhotos = selected
    ? photos.filter((p) => p.service_id === selected.id || (!p.service_id && p.style === selected.style))
    : [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pb-32 pt-8">
      <Link href={`/braiders/${braiderId}`} className="text-sm text-cocoa underline underline-offset-4">Back to profile</Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">Choose a style with {braiderName}</h1>

      {services.length === 0 ? (
        <p className="rounded-xl bg-latte px-4 py-3 text-cocoa">This braider hasn&apos;t added services yet.</p>
      ) : (
        <ul className="flex flex-col gap-3" role="radiogroup" aria-label="Services">
          {services.map((s) => {
            const on = s.id === selectedId;
            const thumb = photos.find((p) => p.service_id === s.id && p.media_type === "photo");
            return (
              <li key={s.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setSelectedId(s.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-3 text-left ${on ? "border-cinnamon" : "border-sand"}`}
                >
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb.media_url} alt="" className="h-16 w-16 flex-none rounded-lg object-cover" />
                  ) : (
                    <span className="h-16 w-16 flex-none rounded-lg bg-latte" />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{s.style}</span>
                    <span className="text-sm text-mocha">
                      {[s.size, s.length, durationLabel(s.duration_min)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="whitespace-nowrap font-semibold">{priceLabel(s)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <section className="flex flex-col gap-4 rounded-2xl bg-latte p-5">
          {selectedPhotos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {selectedPhotos.map((p) =>
                p.media_type === "video" ? (
                  <video key={p.id} src={p.media_url} className="h-32 w-32 flex-none rounded-xl object-cover" muted playsInline controls />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.id} src={p.media_url} alt={selected.style} className="h-32 w-32 flex-none rounded-xl object-cover" />
                ),
              )}
            </div>
          )}
          {selected.description && <p className="leading-relaxed text-cocoa">{selected.description}</p>}
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Price" value={priceLabel(selected)} />
            <Stat label="Time" value={durationLabel(selected.duration_min)} />
            <Stat label="Deposit" value={money(selected.deposit_cents)} accent />
          </div>
          <p className="text-sm text-cocoa">
            {selected.hair_included ? "Hair is included. " : "Bring your own hair, or ask the braider. "}
            Pay the deposit + {money(BOOKING_FEE_CENTS)} booking fee now; the rest goes to the braider on the day.
            {selected.price_type === "starting_at" ? " Final price is confirmed with the braider." : ""}
          </p>
        </section>
      )}

      {selected && (
        <div className="fixed inset-x-0 bottom-0 border-t-[1.5px] border-sand bg-beige/95 px-5 py-4 backdrop-blur">
          <Link
            href={`/braiders/${braiderId}/book?service=${selected.id}`}
            className="relative mx-auto flex min-h-13 max-w-md items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
          >
            Choose a time
            <Sparkle size={14} className="absolute right-5 text-latte" />
          </Link>
        </div>
      )}
    </main>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-mocha">{label}</span>
      <span className={`text-lg font-bold ${accent ? "text-cinnamon" : "text-ink"}`}>{value}</span>
    </div>
  );
}
