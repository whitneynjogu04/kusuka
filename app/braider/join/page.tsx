"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { ensureProfile } from "@/lib/queries/profiles";
import {
  getMyBraider,
  saveBraiderOnboarding,
  uploadProfilePhoto,
  type LicenseStatus,
} from "@/lib/queries/braiders";
import { Button, Chip, Field, TextInput } from "@/components/ui";
import { Blob, Sparkle, Sprig } from "@/components/decor";
import { Steps } from "@/components/Steps";
import { Avatar } from "@/components/Avatar";
import { BraiderNav } from "@/components/AppNav";

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];

// Step 1 of braider onboarding ("About"). Also used later as "Edit my profile".
export default function BraiderJoinPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  // Already-onboarded braiders use this page to edit their profile.
  const [onboarded, setOnboarded] = useState(false);
  const [backHref, setBackHref] = useState("/");

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [atSalon, setAtSalon] = useState(true);
  const [atHome, setAtHome] = useState(false);
  const [travels, setTravels] = useState(false);
  const [radius, setRadius] = useState("5");
  const [zip, setZip] = useState("");
  const [textures, setTextures] = useState<string[]>(["4A", "4B", "4C"]);
  const [license, setLicense] = useState<LicenseStatus>("unknown");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Must be signed in; if they've onboarded before, fill in what they saved
  useEffect(() => {
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return router.replace("/login?as=braider");
        setUser(data.user);
        const profile = await ensureProfile(supabase, data.user); // creates the matching row in profiles if it doesn't exist yet
        setFullName(profile.full_name);
        const saved = await getMyBraider(supabase, data.user.id);
        setOnboarded(Boolean(saved));
        setBackHref(saved ? "/braider/dashboard" : profile.role === "client" ? "/home" : "/");
        if (saved) {
          setFullName(saved.full_name || profile.full_name);
          setBio(saved.bio);
          setAtSalon(saved.work_location === "salon");
          setAtHome(saved.work_location === "home");
          setTravels(saved.travels_to_client);
          setRadius(String(saved.travel_radius_miles ?? 5));
          setZip(saved.zip_code);
          setTextures(saved.textures);
          setLicense(saved.license_status);
          setPhone(saved.phone);
          setPhotoUrl(saved.profile_photo_url);
        }
      })
      .catch(() =>
        setError(
          "Couldn't reach Kusuka's database. Check your connection and try again.",
        ),
      )
      .finally(() => setChecking(false));
  }, [supabase, router]);

  // Show the newly chosen photo straight away
  const preview = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  function toggleTexture(t: string) {
    setTextures((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  }

  async function handleSubmit() {
    if (!user) return;
    if (!atSalon && !atHome && !travels) {
      setError("Choose at least one place where you braid.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveBraiderOnboarding(supabase, user.id, {
        full_name: fullName,
        bio,
        work_location: atSalon ? "salon" : atHome ? "home" : "mobile",
        travels_to_client: travels,
        travel_radius_miles: travels ? Number(radius) || null : null,
        license_status: license,
        zip_code: zip,
        phone,
        textures,
      });
      if (photo) {
        try {
          await uploadProfilePhoto(supabase, user.id, photo);
        } catch (err) {
          setPhoto(null);
          setError(
            `Your details are saved, but the photo didn't upload (${err instanceof Error ? err.message : "unknown error"}). Tap Continue to skip it for now, or choose another photo.`,
          );
          setBusy(false);
          return;
        }
      }
      router.push(onboarded ? "/braider/dashboard" : "/braider/services"); // new braiders: step 2, services then photos
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Your details weren't saved. Try again.",
      );
      setBusy(false);
    }
  }

  if (checking || !user) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-mocha">{error ?? "Loading…"}</p>
        {error && (
          <Link
            href="/"
            className="min-h-11 text-cocoa underline underline-offset-4"
          >
            Back to start
          </Link>
        )}
      </main>
    );
  }

  return (
    <>
    <main className={`relative isolate min-h-dvh overflow-hidden px-6 pt-8 ${onboarded ? "pb-28" : "pb-12"}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={230} className="absolute -right-28 top-16 text-latte" />
        <Sparkle size={20} className="absolute right-10 top-24 text-cinnamon" />
        <Blob
          size={200}
          variant={1}
          className="absolute -left-32 top-175 text-sand"
        />
        <Sprig
          height={120}
          leafFill="#e6d5c1"
          className="absolute right-2 top-130 rotate-12 text-cinnamon"
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="mx-auto flex w-full max-w-md flex-col gap-6"
      >
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            aria-label={onboarded ? "Back to dashboard" : "Back"}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-latte"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
          <h1 className="font-display font-soft text-2xl font-semibold">
            {onboarded ? "Edit your profile" : "Join as a braider"}
          </h1>
        </div>

        {!onboarded && <Steps current={1} />}

        <p className="rounded-xl bg-latte px-4 py-3 text-sm leading-relaxed text-cocoa">
          Free to join. No monthly fees or commission. Prefer help? We&apos;ll
          set up your profile with you in person.
        </p>

        <div className="flex items-center gap-4">
          <Avatar url={preview ?? photoUrl} name={fullName} size={80} />
          <label className="flex min-h-11 cursor-pointer items-center rounded-xl border-[1.5px] border-ink bg-card px-4 text-sm font-semibold hover:bg-latte">
            {preview || photoUrl ? "Change profile photo" : "Add profile photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <Field label="Name" htmlFor="name">
          <TextInput
            id="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name or business name"
          />
        </Field>

        <Field label="About you" htmlFor="bio">
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Styles you absolutely love, done with care!"
            className="min-h-24 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 py-3 text-[15px] focus:border-cinnamon focus:outline-none"
          />
        </Field>

        <Field label="Where do you braid?">
          <div className="flex flex-col gap-1">
            <Check checked={atSalon} onChange={setAtSalon} label="My salon" />
            <Check checked={atHome} onChange={setAtHome} label="My home" />
            <Check
              checked={travels}
              onChange={setTravels}
              label="I travel to clients"
            />
            {travels && (
              <div className="ml-8 flex items-center gap-2 text-[15px]">
                up to
                <div className="w-20">
                  <TextInput
                    aria-label="Miles"
                    type="number"
                    min={1}
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                  />
                </div>
                miles
              </div>
            )}
          </div>
        </Field>

        <Field label="ZIP code" htmlFor="zip">
          <TextInput
            id="zip"
            inputMode="numeric"
            maxLength={5}
            required
            value={zip}
            onChange={(e) => setZip(e.target.value)}
            placeholder="08544"
          />
        </Field>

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

        <Field label="NJ braiding licence" htmlFor="license">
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
            pattern="[0-9()+\-\s]{10,}"
            title="Enter a phone number, e.g. (609) 555-0123"
          />
          <span className="text-xs text-mocha">
            Private. Only shared with a client after they&apos;ve paid and
            you&apos;ve accepted.
          </span>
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
          {busy ? "Saving…" : "Continue to services"}
        </Button>
      </form>
    </main>
      {onboarded && <BraiderNav />}
    </>
  );
}

function Check({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-[15px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-cinnamon"
      />
      {label}
    </label>
  );
}
