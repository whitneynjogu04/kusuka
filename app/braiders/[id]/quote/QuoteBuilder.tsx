"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { durationLabel, getServices, priceLabel, type Service } from "@/lib/queries/services";
import { getCategories, type Category } from "@/lib/queries/categories";
import { getPortfolio, type PortfolioItem } from "@/lib/queries/portfolio";
import { BOOKING_FEE_CENTS, money } from "@/lib/format";
import { Sparkle } from "@/components/decor";

// The braider's service menu, grouped by their own categories (like other booking sites).
export default function QuoteBuilder({ braiderId }: { braiderId: string }) {
  const [supabase] = useState(() => createClient());
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [photos, setPhotos] = useState<PortfolioItem[]>([]);
  const [braiderName, setBraiderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([
      getCategories(supabase, braiderId),
      getServices(supabase, braiderId),
      getPortfolio(supabase, braiderId),
      supabase.from("profiles").select("full_name").eq("id", braiderId).maybeSingle(),
    ])
      .then(([cats, rows, pics, profile]) => {
        setCategories(cats);
        setServices(rows);
        setPhotos(pics);
        setBraiderName(profile.data?.full_name ?? "this braider");
        const firstWithServices = cats.find((c) => rows.some((s) => s.category_id === c.id));
        setOpen(firstWithServices?.id ?? (rows.length ? "other" : null));
      })
      .finally(() => setLoading(false));
  }, [supabase, braiderId]);

  if (loading) return <main className="flex min-h-dvh items-center justify-center text-mocha">Loading…</main>;

  const groups = [
    ...categories.map((c) => ({ id: c.id, name: c.name, items: services.filter((s) => s.category_id === c.id) })),
    { id: "other", name: categories.length ? "Other services" : "Services", items: services.filter((s) => !s.category_id || !categories.some((c) => c.id === s.category_id)) },
  ].filter((g) => g.items.length > 0);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pb-12 pt-8">
      <Link href={`/braiders/${braiderId}`} className="text-sm text-cocoa underline underline-offset-4">Back to profile</Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">Book with {braiderName}</h1>
      <p className="-mt-3 text-sm text-mocha">
        Choose a service. You&apos;ll pay the deposit + {money(BOOKING_FEE_CENTS)} booking fee now; the rest goes to the braider on the day.
      </p>

      {groups.length === 0 && <p className="rounded-xl bg-latte px-4 py-3 text-cocoa">This braider hasn&apos;t added services yet.</p>}

      <div className="flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-sand bg-card">
        {groups.map((g, gi) => {
          const isOpen = open === g.id;
          return (
            <section key={g.id} className={gi > 0 ? "border-t-[1.5px] border-sand" : ""}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : g.id)}
                className="flex min-h-16 w-full items-center justify-between gap-3 px-5 text-left"
              >
                <span className="flex items-center gap-2 font-semibold uppercase tracking-wide text-cocoa">
                  {gi + 1}. <Sparkle size={14} className="text-caramel" /> {g.name}
                </span>
                <span className="text-sm text-mocha">{g.items.length} {isOpen ? "▴" : "▾"}</span>
              </button>

              {isOpen && (
                <ul className="flex flex-col">
                  {g.items.map((s) => {
                    const pics = photos.filter((p) => p.service_id === s.id || (!p.service_id && p.style === s.style));
                    const showAll = expanded.includes(s.id);
                    return (
                      <li key={s.id} className="flex flex-col gap-3 border-t border-sand bg-beige/40 px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="font-semibold text-ink">{s.style}</span>
                            <span className="text-sm text-mocha">
                              {durationLabel(s.duration_min)} @ {priceLabel(s)}
                            </span>
                          </div>
                          <Link
                            href={`/braiders/${braiderId}/book?service=${s.id}`}
                            className="flex min-h-11 flex-none items-center rounded-xl bg-cinnamon px-4 text-sm font-semibold text-white"
                          >
                            Select
                          </Link>
                        </div>

                        {pics.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {pics.map((p) =>
                              p.media_type === "video" ? (
                                <video key={p.id} src={p.media_url} className="h-24 w-24 flex-none rounded-lg object-cover" muted playsInline controls />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={p.id} src={p.media_url} alt={s.style} className="h-24 w-24 flex-none rounded-lg object-cover" />
                              ),
                            )}
                          </div>
                        )}

                        {s.description && (
                          <div className="flex flex-col gap-1">
                            <p className={`text-sm leading-relaxed text-cocoa ${showAll ? "" : "line-clamp-3"}`}>{s.description}</p>
                            {s.description.length > 140 && (
                              <button
                                type="button"
                                onClick={() => setExpanded((prev) => (showAll ? prev.filter((x) => x !== s.id) : [...prev, s.id]))}
                                className="min-h-9 self-start text-xs font-semibold uppercase tracking-wide text-cinnamon"
                              >
                                {showAll ? "Show less" : "Show all"}
                              </button>
                            )}
                          </div>
                        )}

                        <p className="text-xs text-mocha">
                          Deposit {money(s.deposit_cents)}
                          {s.hair_included ? " · hair included" : ""}
                          {s.price_type === "starting_at" ? " · final price confirmed with the braider" : ""}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
