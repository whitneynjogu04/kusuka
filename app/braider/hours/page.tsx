"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { BraiderNav } from "@/components/AppNav";
import { braiderPageRedirect } from "@/lib/queries/braiders";
import {
  addBlockedDay,
  DAYS,
  getBlockedDays,
  getHours,
  removeBlockedDay,
  saveHours,
  type DayHours,
} from "@/lib/queries/hours";
import { Button, Field } from "@/components/ui";

const box =
  "min-h-12 rounded-[10px] border-[1.5px] border-toffee bg-card px-3 text-[15px] focus:border-cinnamon focus:outline-none";

function msg(err: unknown) {
  if (err instanceof Error) return err.message;
  return (err as { message?: string })?.message ?? "Something went wrong. Try again.";
}

function prettyDay(day: string) {
  return new Date(`${day}T00:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

// Braiders set the hours students can book, plus days off.
export default function BraiderHoursPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [braiderId, setBraiderId] = useState<string | null>(null);
  const [days, setDays] = useState<DayHours[] | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [newBlock, setNewBlock] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login?as=braider");
      const away = await braiderPageRedirect(supabase, data.user.id);
      if (away) return router.replace(away); // clients go home, new braiders finish joining
      setBraiderId(data.user.id);
      try {
        const [h, b] = await Promise.all([
          getHours(supabase, data.user.id),
          getBlockedDays(supabase, data.user.id),
        ]);
        setDays(h);
        setBlocked(b);
      } catch (err) {
        setError(msg(err));
      }
    });
  }, [supabase, router]);

  function update(weekday: number, patch: Partial<DayHours>) {
    setDays((prev) => prev?.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)) ?? null);
  }

  async function onSave() {
    if (!braiderId || !days) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await saveHours(supabase, braiderId, days);
      setMessage("Hours saved.");
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }

  async function onAddBlock() {
    if (!braiderId || !newBlock) return;
    setBusy(true);
    setError(null);
    try {
      await addBlockedDay(supabase, braiderId, newBlock);
      setBlocked(await getBlockedDays(supabase, braiderId));
      setNewBlock("");
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }

  async function onRemoveBlock(day: string) {
    if (!braiderId) return;
    setBusy(true);
    setError(null);
    try {
      await removeBlockedDay(supabase, braiderId, day);
      setBlocked(await getBlockedDays(supabase, braiderId));
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-28 pt-10">
      <Link href="/braider/dashboard" className="text-sm text-cocoa underline underline-offset-4">
        Back to dashboard
      </Link>
      <h1 className="font-display font-soft text-3xl font-semibold">Your hours</h1>
      <p className="text-sm text-mocha">
        Students can only book inside these hours. Times are New York time.
      </p>

      {!days && !error && <p className="text-mocha">Loading…</p>}

      {days && (
        <section className="flex flex-col gap-3">
          {days.map((d) => (
            <div
              key={d.weekday}
              className="flex flex-col gap-2 rounded-xl border-[1.5px] border-sand bg-card p-3"
            >
              <label className="flex items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={d.open}
                  onChange={(e) => update(d.weekday, { open: e.target.checked })}
                  className="h-5 w-5 accent-cinnamon"
                />
                {DAYS[d.weekday]}
              </label>
              {d.open && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="From" htmlFor={`s${d.weekday}`}>
                    <input
                      id={`s${d.weekday}`}
                      type="time"
                      value={d.start}
                      onChange={(e) => update(d.weekday, { start: e.target.value })}
                      className={`${box} w-full`}
                    />
                  </Field>
                  <Field label="To" htmlFor={`e${d.weekday}`}>
                    <input
                      id={`e${d.weekday}`}
                      type="time"
                      value={d.end}
                      onChange={(e) => update(d.weekday, { end: e.target.value })}
                      className={`${box} w-full`}
                    />
                  </Field>
                </div>
              )}
            </div>
          ))}
          <Button type="button" onClick={onSave} disabled={busy}>
            {busy ? "Saving…" : "Save hours"}
          </Button>
        </section>
      )}

      {days && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display font-soft text-xl font-semibold">Days off</h2>
          <p className="text-sm text-mocha">Exams, breaks, or any day you won&apos;t take bookings.</p>
          <div className="flex gap-2">
            <input
              type="date"
              value={newBlock}
              onChange={(e) => setNewBlock(e.target.value)}
              className={`${box} flex-1`}
              aria-label="Day off"
            />
            <Button type="button" onClick={onAddBlock} disabled={busy || !newBlock}>
              Add
            </Button>
          </div>
          {blocked.length === 0 ? (
            <p className="text-sm text-mocha">No days off set.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {blocked.map((day) => (
                <li
                  key={day}
                  className="flex items-center justify-between rounded-xl border-[1.5px] border-sand bg-card px-4 py-3"
                >
                  <span>{prettyDay(day)}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveBlock(day)}
                    disabled={busy}
                    className="text-sm text-cocoa underline underline-offset-4"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {message && <p className="text-sm text-cocoa">{message}</p>}
      {error && (
        <p role="alert" className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa">
          {error}
        </p>
      )}
    </main>
      <BraiderNav />
    </>
  );
}
