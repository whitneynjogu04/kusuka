"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { braiderName, getMyBooking, hasReview, type MyBooking } from "@/lib/queries/myBookings";
import { Button, Chip, Field } from "@/components/ui";

const TEXTURES = ["3A", "3B", "3C", "4A", "4B", "4C"];

// Verified review: only the client of a COMPLETED booking can post (the database enforces it).
export default function ReviewForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [booking, setBooking] = useState<MyBooking | null>(null);
  const [rating, setRating] = useState(5);
  const [texture, setTexture] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return router.replace("/login");
        setUser(data.user);
        const [b, { data: profile }] = await Promise.all([
          getMyBooking(supabase, bookingId),
          supabase.from("profiles").select("hair_texture").eq("id", data.user.id).maybeSingle(),
        ]);
        setBooking(b);
        if (profile?.hair_texture) setTexture(profile.hair_texture);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load this booking."));
  }, [supabase, router, bookingId]);

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function handleSubmit() {
    if (!user || !booking) return;
    setBusy(true);
    setError(null);
    try {
      let photoUrl: string | null = null;
      if (photo) {
        if (!photo.size) throw new Error("That photo couldn't be read. Try a JPG or PNG saved on your device.");
        const path = `${user.id}/review-${booking.id}-${Date.now()}`;
        const { error: upErr } = await supabase.storage.from("portfolio").upload(path, photo, { contentType: photo.type || "image/jpeg" });
        if (upErr) throw upErr;
        photoUrl = supabase.storage.from("portfolio").getPublicUrl(path).data.publicUrl;
      }
      const { error: insertError } = await supabase.from("reviews").insert({
        booking_id: booking.id,
        rating,
        client_texture: texture,
        comment: comment || null,
        photo_url: photoUrl,
      });
      if (insertError) throw insertError;
      if (texture) await supabase.from("profiles").update({ hair_texture: texture }).eq("id", user.id);
      router.push(`/bookings/${booking.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your review wasn't posted. Try again.");
      setBusy(false);
    }
  }

  if (!booking) return <main className="flex min-h-dvh items-center justify-center px-6 text-mocha">{error ?? "Loading…"}</main>;

  if (booking.status !== "completed" || hasReview(booking)) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-mocha">
          {hasReview(booking) ? "You've already reviewed this booking. Thank you!" : "You can review once your braider marks the appointment complete."}
        </p>
        <Link href={`/bookings/${booking.id}`} className="min-h-11 text-cocoa underline underline-offset-4">Back to booking</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-12 pt-10">
      <Link href={`/bookings/${booking.id}`} className="text-sm text-cocoa underline underline-offset-4">Back</Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">How did {braiderName(booking)} do?</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="flex flex-col gap-6"
      >
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onClick={() => setRating(n)}
              className={`h-12 w-12 text-4xl leading-none ${n <= rating ? "text-cinnamon" : "text-sand"}`}
            >
              ★
            </button>
          ))}
        </div>

        <Field label="Photo of your finished style" htmlFor="rphoto">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Your finished style" className="h-48 w-full rounded-xl object-cover" />
          )}
          <input
            id="rphoto"
            type="file"
            accept="image/*"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            className="text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-cinnamon file:px-4 file:font-semibold file:text-white"
          />
        </Field>

        <Field label="Your hair texture">
          <div className="flex flex-wrap gap-2">
            {TEXTURES.map((t) => (
              <Chip key={t} selected={texture === t} onClick={() => setTexture(texture === t ? null : t)}>
                {t}
              </Chip>
            ))}
          </div>
          <span className="text-xs text-mocha">This helps students with hair like yours find the right braider.</span>
        </Field>

        <Field label="Your review" htmlFor="comment">
          <textarea
            id="comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="How was the result, timing and price?"
            className="min-h-28 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 py-3 text-[15px] focus:border-cinnamon focus:outline-none"
          />
        </Field>

        <p className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">Only clients with a completed Kusuka booking can review.</p>

        {error && <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">{error}</p>}

        <Button type="submit" disabled={busy}>{busy ? "Posting…" : "Post verified review"}</Button>
      </form>
    </main>
  );
}
