"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getPortfolio, type PortfolioItem } from "@/lib/queries/portfolio";
import { getServices, type Service } from "@/lib/queries/services";
import { hours, money } from "@/lib/format";
import { Chip } from "@/components/ui";
import { Avatar } from "@/components/Avatar";
import { Blob, Sparkle } from "@/components/decor";
import { BraiderHours } from "@/components/BraiderHours";

type Braider = {
  id: string;
  bio: string | null;
  work_location: "salon" | "home" | "mobile" | null;
  travels_to_client: boolean | null;
  travel_radius_miles: number | null;
  license_status: string | null;
  area_name: string | null;
  profile_photo_url: string | null;
  onboarded_in_person: boolean | null;
};
type Review = {
  id: string;
  rating: number;
  client_texture: string | null;
  comment: string | null;
  photo_url: string | null;
  created_at: string;
};
type TextureCount = {
  client_texture: string;
  verified_reviews: number;
  avg_rating: number | null;
};

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];
const WHERE = {
  salon: "Salon or shop",
  home: "Home studio",
  mobile: "Travels to clients",
};

// Public braider profile: proof of skill, by hair texture.
export default function BraiderProfile({ braiderId }: { braiderId: string }) {
  const [supabase] = useState(() => createClient());
  const [braider, setBraider] = useState<Braider | null>(null);
  const [name, setName] = useState("");
  const [textures, setTextures] = useState<string[]>([]);
  const [counts, setCounts] = useState<TextureCount[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [texture, setTexture] = useState("4C");
  const [styleFilter, setStyleFilter] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [isBraiderViewer, setIsBraiderViewer] = useState(false);

  // Who is looking: the braider themselves, another braider, a client, or a signed-out visitor.
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setIsOwner(data.user.id === braiderId);
      const { data: me } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      setIsBraiderViewer(me?.role === "braider");
    });
  }, [supabase, braiderId]);

  useEffect(() => {
    Promise.all([
      supabase.from("braiders").select("*").eq("id", braiderId).maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", braiderId)
        .maybeSingle(),
      supabase
        .from("braider_textures")
        .select("texture")
        .eq("braider_id", braiderId),
      supabase
        .from("verified_texture_counts")
        .select("client_texture, verified_reviews, avg_rating")
        .eq("braider_id", braiderId),
      getServices(supabase, braiderId),
      getPortfolio(supabase, braiderId),
      supabase
        .from("reviews")
        .select("id, rating, client_texture, comment, photo_url, created_at")
        .eq("braider_id", braiderId)
        .order("created_at", { ascending: false }),
    ])
      .then(([b, p, t, c, s, pf, r]) => {
        if (!b.data) {
          setError("This braider couldn't be found.");
          return;
        }
        setBraider(b.data as Braider);
        setName(p.data?.full_name ?? "Braider");
        const list = (t.data ?? []).map((row) => row.texture as string);
        setTextures(list);
        if (list.length && !list.includes("4C")) setTexture(list[0]);
        setCounts((c.data ?? []) as TextureCount[]);
        setServices(s);
        setPortfolio(pf);
        setReviews((r.data ?? []) as Review[]);
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Couldn't load this profile.",
        ),
      );
  }, [supabase, braiderId]);

  if (error) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-mocha">{error}</p>
        <Link
          href="/search"
          className="min-h-11 text-cocoa underline underline-offset-4"
        >
          Back to search
        </Link>
      </main>
    );
  }
  if (!braider)
    return (
      <main className="flex min-h-dvh items-center justify-center text-mocha">
        Loading…
      </main>
    );

  const selected = counts.find((c) => c.client_texture === texture);
  const styles = [
    ...new Set(
      portfolio.map((p) => p.style).filter((s): s is string => Boolean(s)),
    ),
  ];
  const shownWork = styleFilter
    ? portfolio.filter((p) => p.style === styleFilter)
    : portfolio;
  const shownReviews = reviews
    .filter((r) => !r.client_texture || r.client_texture === texture)
    .concat(
      reviews.filter((r) => r.client_texture && r.client_texture !== texture),
    );

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={250} className="absolute -right-28 top-40 text-latte" />
        <Blob
          size={250}
          variant={1}
          className="absolute -left-32 top-190 text-sand"
        />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 pb-32 pt-6">
        <Link
          href={isBraiderViewer ? "/braider/dashboard" : "/search"}
          className="text-sm text-cocoa underline underline-offset-4"
        >
          {isBraiderViewer ? "Back to dashboard" : "Back to search"}
        </Link>
        {isOwner && (
          <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
            This is how clients see your profile.
          </p>
        )}

        {/* Header */}
        <div className="flex items-center gap-4">
          <Avatar url={braider.profile_photo_url} name={name} size={84} />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-display font-soft text-3xl font-semibold leading-tight">
              {name}
            </h1>
            <p className="text-sm text-mocha">
              {braider.work_location ? WHERE[braider.work_location] : ""}
              {braider.area_name ? ` · ${braider.area_name}` : ""}
              {braider.travels_to_client && braider.travel_radius_miles
                ? ` · travels up to ${braider.travel_radius_miles} mi`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {braider.license_status === "licensed" && <Tag>NJ licensed</Tag>}
          {braider.travels_to_client && <Tag>Comes to you</Tag>}
          {braider.onboarded_in_person && <Tag>Onboarded by Kusuka</Tag>}
        </div>
        {braider.bio && (
          <p className="leading-relaxed text-cocoa">{braider.bio}</p>
        )}

        {/* Verified by hair texture: the selling point */}
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-cinnamon bg-card p-4">
          <div className="flex flex-wrap gap-2">
            {TEXTURES.map((t) => (
              <Chip
                key={t}
                selected={texture === t}
                onClick={() => setTexture(t)}
                className="min-h-9 px-3 text-sm"
              >
                {t}
              </Chip>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="relative font-display text-5xl font-semibold text-cinnamon">
              {selected?.verified_reviews ?? 0}
              <Sparkle
                size={14}
                className="absolute -right-4 top-0 text-caramel"
              />
            </span>
            <div className="flex flex-col">
              <span className="font-semibold">
                verified{" "}
                {selected?.verified_reviews === 1 ? "client" : "clients"} with{" "}
                {texture} hair
              </span>
              <span className="text-sm text-mocha">
                {selected?.avg_rating
                  ? `★ ${selected.avg_rating} from ${texture} clients`
                  : textures.includes(texture)
                    ? `Works with ${texture} hair · no reviews yet`
                    : `Hasn't listed ${texture}`}
              </span>
            </div>
          </div>
        </section>

        {/* Portfolio */}
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Past work</h2>
          {styles.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={styleFilter === null}
                onClick={() => setStyleFilter(null)}
                className="min-h-9 px-3 text-sm"
              >
                All
              </Chip>
              {styles.map((s) => (
                <Chip
                  key={s}
                  selected={styleFilter === s}
                  onClick={() => setStyleFilter(s)}
                  className="min-h-9 px-3 text-sm"
                >
                  {s}
                </Chip>
              ))}
            </div>
          )}
          {shownWork.length === 0 ? (
            <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">
              No photos yet.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-1.5">
              {shownWork.map((item) => (
                <li
                  key={item.id}
                  className="overflow-hidden rounded-lg bg-latte"
                >
                  {item.media_type === "video" ? (
                    <video
                      src={item.media_url}
                      className="aspect-square w-full object-cover"
                      muted
                      playsInline
                      controls
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.media_url}
                      alt={item.caption ?? item.style ?? "Braiding work"}
                      className="aspect-square w-full object-cover"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Services */}
        <section className="flex flex-col">
          <h2 className="mb-1 text-lg font-semibold">Services</h2>
          {services.length === 0 && (
            <p className="text-sm text-mocha">No prices added yet.</p>
          )}
          {services.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 border-b border-sand py-3 text-[15px]"
            >
              <span>
                {s.style}
                <span className="block text-xs text-mocha">
                  {s.size} · {s.length}
                  {s.hair_included ? " · hair included" : ""}
                </span>
              </span>
              <span className="whitespace-nowrap text-mocha">
                {money(s.price_cents)} · {hours(s.duration_min)}
              </span>
            </div>
          ))}
        </section>

        {/* Hours, so clients can pick a time that works */}
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Hours</h2>
          <BraiderHours supabase={supabase} braiderId={braiderId} />
        </section>

        {/* Reviews */}
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Verified reviews</h2>
          {shownReviews.length === 0 && (
            <p className="rounded-xl bg-card px-4 py-6 text-center text-sm text-mocha">
              No reviews yet.
            </p>
          )}
          {shownReviews.map((r) => (
            <div
              key={r.id}
              className="flex gap-3 rounded-xl border-[1.5px] border-sand bg-card p-3"
            >
              {r.photo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={r.photo_url}
                  alt="Finished style"
                  className="h-20 w-20 flex-none rounded-lg object-cover"
                />
              )}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap gap-1.5">
                  <Tag>{"★".repeat(r.rating)}</Tag>
                  {r.client_texture && <Tag>{r.client_texture} hair</Tag>}
                  <Tag>Verified booking</Tag>
                </div>
                {r.comment && <p className="text-sm text-cocoa">{r.comment}</p>}
              </div>
            </div>
          ))}
        </section>
      </main>

      {/* Sticky call to action */}
      {services.length > 0 && !isBraiderViewer && (
        <div className="fixed inset-x-0 bottom-0 border-t-[1.5px] border-sand bg-beige/95 px-5 py-4 backdrop-blur">
          <Link
            href={`/braiders/${braiderId}/quote`}
            className="mx-auto flex min-h-13 max-w-md items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
          >
            Price a style
          </Link>
        </div>
      )}
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-latte px-2.5 py-1 text-xs font-semibold text-cocoa">
      {children}
    </span>
  );
}
