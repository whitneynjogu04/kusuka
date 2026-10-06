"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { ensureProfile } from "@/lib/queries/profiles";
import {
  saveBraiderOnboarding,
  type LicenseStatus,
  type WorkLocation,
} from "@/lib/queries/braiders";
import { Button, Chip, Field, TextInput } from "@/components/ui";
import { Blob, Sparkle, Sprig } from "@/components/decor";

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];

export default function BraiderJoinPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [bio, setBio] = useState("");
  const [workLocation, setWorkLocation] = useState<WorkLocation>("salon");
  const [travels, setTravels] = useState(false);
  const [radius, setRadius] = useState("5");
  const [textures, setTextures] = useState<string[]>(["4A", "4B", "4C"]);
  const [license, setLicense] = useState<LicenseStatus>("unknown");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // must be signed in to join as a braider
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.replace("/login?as=braider");
      else setUser(data.user);
    });
  }, [supabase, router]);

  function toggleTexture(t: string) {
    setTextures((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await ensureProfile(supabase, user);
      await saveBraiderOnboarding(supabase, user.id, {
        bio,
        work_location: workLocation,
        travels_to_client: travels || workLocation === "mobile",
        travel_radius_miles:
          travels || workLocation === "mobile" ? Number(radius) || null : null,
        license_status: license,
        phone,
        textures,
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Your details weren't saved. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!user) return <main className="min-h-dvh" />;

  if (done) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-espresso px-6 text-center text-cream">
        <Sparkle size={28} className="text-latte" />
        <h1 className="font-display text-4xl italic">You&apos;re on Kusuka</h1>
        <p className="max-w-xs text-latte">
          Next, add your services and photos of your work.
        </p>
        <Link
          href="/home"
          className="mt-4 min-h-11 underline underline-offset-4"
        >
          Go to the app
        </Link>
      </main>
    );
  }

  return (
    <main className="relative isolate min-h-dvh overflow-hidden px-6 pb-10 pt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={230} className="absolute -right-28 -top-20 text-latte" />
        <Sparkle size={22} className="absolute right-8 top-20 text-cinnamon" />
        <Sprig
          height={120}
          leafFill="#e6d5c1"
          className="absolute -left-2 top-140 -rotate-12 text-cinnamon"
        />
      </div>

      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-md flex-col gap-6"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-display font-soft text-4xl font-semibold leading-tight">
            Join as a braider
          </h1>
          <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
            Free to join. No monthly fees or commission.
          </p>
        </div>

        <Field label="About you" htmlFor="bio">
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Styles you love, years braiding"
            className="min-h-24 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 py-3 text-[15px] focus:border-cinnamon focus:outline-none"
          />
        </Field>

        <Field label="Where do you braid?" htmlFor="where">
          <select
            id="where"
            value={workLocation}
            onChange={(e) => setWorkLocation(e.target.value as WorkLocation)}
            className="min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px]"
          >
            <option value="salon">My salon or shop</option>
            <option value="home">My home</option>
            <option value="mobile">I only travel to clients</option>
          </select>
        </Field>

        {workLocation !== "mobile" && (
          <label className="flex min-h-11 items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              checked={travels}
              onChange={(e) => setTravels(e.target.checked)}
              className="h-5 w-5 accent-cinnamon"
            />
            I can also travel to clients
          </label>
        )}

        {(travels || workLocation === "mobile") && (
          <Field label="How far will you travel? (miles)" htmlFor="radius">
            <TextInput
              id="radius"
              type="number"
              min={1}
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            />
          </Field>
        )}

        <Field label="Hair textures you work with">
          <div className="flex flex-wrap gap-2">
            {TEXTURES.map((t) => (
              <Chip
                key={t}
                selected={textures.includes(t)}
                onClick={() => toggleTexture(t)}
              >
                {t}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label="New Jersey braiding licence" htmlFor="license">
          <select
            id="license"
            value={license}
            onChange={(e) => setLicense(e.target.value as LicenseStatus)}
            className="min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px]"
          >
            <option value="licensed">Licensed</option>
            <option value="in_training">In training</option>
            <option value="unlicensed">Not yet</option>
            <option value="unknown">Prefer not to say</option>
          </select>
        </Field>

        <Field label="Phone for booking texts" htmlFor="phone">
          <TextInput
            id="phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
          />
        </Field>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save and continue"}
        </Button>
      </form>
    </main>
  );
}
