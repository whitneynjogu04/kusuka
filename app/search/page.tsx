"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ClientNav } from "@/components/AppNav";
import {
  markSearchStart,
  searchBraiders,
  type SearchResult,
} from "@/lib/queries/search";
import { money } from "@/lib/format";
import { Chip } from "@/components/ui";
import { Blob, Sparkle } from "@/components/decor";
import Link from "next/link";

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];

export default function SearchPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [texture, setTexture] = useState<string | null>("4C");
  const [sort, setSort] = useState<"match" | "closest">("match");
  const [comesToYou, setComesToYou] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const searching = name.trim().length > 0; // a name search looks across all textures

  // this configuration is for students who have signed in
  // if not a user, re-route to the login page
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login");
      const { data: me } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      if (me?.role === "braider") return router.replace("/braider/dashboard"); // search is for clients
      markSearchStart(); // start the timer for booking
    });
  }, [supabase, router]); // make a note for the user whose time slot is occupied by another client so that they are not confused
  // on as to why they cannot book a braider.
  // if texture is changed, rerun the search
  useEffect(() => {
    let cancelled = false;

    searchBraiders(supabase, searching ? null : texture)
      .then((rows) => {
        if (!cancelled) {
          setResults(rows);
          setError(null);
        }
      })
      .catch(
        (err) =>
          !cancelled &&
          setError(err instanceof Error ? err.message : "Search failed"),
      )
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [supabase, texture, searching]);

  const shown = useMemo(() => {
    const q = name.trim().toLowerCase();
    const list = (
      comesToYou ? results.filter((r) => r.travels_to_client) : [...results]
    ).filter((r) => !q || r.full_name?.toLowerCase().includes(q));
    if (sort === "match") {
      list.sort(
        (a, b) =>
          b.verified_reviews - a.verified_reviews ||
          (a.distance_miles ?? 999) - (b.distance_miles ?? 999),
      );
    }
    return list; // "closest" keeps the database order (nearest first)
  }, [results, sort, comesToYou, name]);

  return (
    <>
    <main className="relative isolate min-h-dvh overflow-hidden px-5 pb-28 pt-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={220} className="absolute -right-28 top-6 text-latte" />
        <Sparkle size={20} className="absolute right-8 top-24 text-cinnamon" />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <h1 className="font-display font-soft text-3xl font-semibold leading-tight">
          Braiders near campus
        </h1>

        <input
          type="search"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Search by braider name"
          aria-label="Search by braider name"
          className="min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px] focus:border-cinnamon focus:outline-none"
        />
        {searching && (
          <p className="text-sm text-mocha">Searching all hair textures.</p>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-mocha">Your hair texture</p>
          <div className="flex flex-wrap gap-2">
            <Chip selected={texture === null} onClick={() => setTexture(null)}>
              Any
            </Chip>
            {TEXTURES.map((t) => (
              <Chip
                key={t}
                selected={texture === t}
                onClick={() => setTexture(t)}
              >
                {t}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Chip selected={sort === "match"} onClick={() => setSort("match")}>
            Best match
          </Chip>
          <Chip
            selected={sort === "closest"}
            onClick={() => setSort("closest")}
          >
            Closest first
          </Chip>
          <Chip
            selected={comesToYou}
            onClick={() => setComesToYou(!comesToYou)}
          >
            Comes to you
          </Chip>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa"
          >
            {error}
          </p>
        )}
        {loading && <p className="text-mocha">Finding braiders…</p>}
        {!loading && !error && (
          <p className="text-sm text-mocha">
            {shown.length} {shown.length === 1 ? "braider" : "braiders"}
            {texture && !searching ? ` who work with ${texture} hair` : ""}
          </p>
        )}

        <ul className="flex flex-col gap-3">
          {shown.map((b) => (
            <li
              key={b.braider_id}
              className="flex gap-3.5 rounded-xl border-[1.5px] border-sand bg-card p-3"
            >
              {b.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={b.cover_url}
                  alt={`Braids by ${b.full_name}`}
                  className="h-28 w-24 flex-none rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-28 w-24 flex-none items-center justify-center rounded-lg bg-latte text-xs text-mocha">
                  No photo yet
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link
                  href={`/braiders/${b.braider_id}`}
                  className="font-semibold text-ink hover:underline"
                >
                  {b.full_name}
                </Link>
                {texture && (
                  <p className="text-sm font-semibold text-cinnamon">
                    {b.verified_reviews} verified {texture}{" "}
                    {b.verified_reviews === 1 ? "client" : "clients"}
                    {b.avg_rating ? ` · ★ ${b.avg_rating}` : ""}
                  </p>
                )}
                <p className="text-sm text-mocha">
                  {b.distance_miles != null
                    ? `${b.distance_miles} mi away`
                    : "Distance unknown"}
                  {b.area_name ? ` · ${b.area_name}` : ""}
                </p>
                <p className="text-sm text-mocha">
                  From {money(b.from_price_cents)}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {b.license_status === "licensed" && (
                    <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
                      NJ licensed
                    </span>
                  )}
                  {b.travels_to_client && (
                    <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
                      Comes to you
                    </span>
                  )}
                  <Link
                    href={`/braiders/${b.braider_id}/quote`}
                    className="ml-auto text-sm font-semibold text-cinnamon underline underline-offset-4"
                  >
                    Get a quote
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
      <ClientNav />
    </>
  );
}
