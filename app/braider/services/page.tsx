"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  addService,
  getServices,
  removeService,
  LENGTHS,
  SIZES,
  STYLES,
  type Service,
} from "@/lib/queries/services";
import { hours, money } from "@/lib/format";
import { Button, Chip, Field, TextInput } from "@/components/ui";

// braiders will manually add their services
export default function BraiderServicesPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [braiderId, setBraiderId] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [style, setStyle] = useState("");
  const [size, setSize] = useState("medium");
  const [length, setLength] = useState("mid-back");
  const [hairIncluded, setHairIncluded] = useState(true);
  const [price, setPrice] = useState("");
  const [time, setTime] = useState("");
  const [deposit, setDeposit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login?as=braider");
      setBraiderId(data.user.id);
      setServices(await getServices(supabase, data.user.id));
    });
  }, [supabase, router]);

  async function handleAdd() {
    if (!braiderId) return;
    if (!style.trim()) {
      setError("Please enter a style");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addService(supabase, braiderId, {
        style,
        size,
        length,
        hair_included: hairIncluded,
        price_cents: Math.round(Number(price) * 100),
        duration_min: Math.round(Number(time) * 60),
        deposit_cents: Math.round(Number(deposit || 0) * 100),
      });
      setServices(await getServices(supabase, braiderId));
      setPrice("");
      setTime("");
      setDeposit("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "That service wasn't saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(id: string) {
    if (!braiderId) return;
    await removeService(supabase, id);
    setServices(await getServices(supabase, braiderId));
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-12 pt-10">
      <Link
        href="/home"
        className="text-sm text-cocoa underline underline-offset-4"
      >
        Back
      </Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">
        My services and prices
      </h1>

      {services.length > 0 && (
        <ul className="flex flex-col gap-2">
          {services.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-xl border-[1.5px] border-sand bg-card px-4 py-3"
            >
              <div className="flex flex-col">
                <span className="font-semibold">{s.style}</span>
                <span className="text-sm text-mocha">
                  {s.size} · {s.length} ·{" "}
                  {s.hair_included ? "hair included" : "bring your own hair"}
                </span>
                <span className="text-sm text-mocha">
                  {money(s.price_cents)} · {hours(s.duration_min)} · deposit{" "}
                  {money(s.deposit_cents)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(s.id)}
                className="min-h-11 text-sm text-cocoa underline underline-offset-4"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAdd();
        }}
        className="flex flex-col gap-5 rounded-2xl bg-latte/50 p-5"
      >
        <h2 className="text-lg font-semibold">Add a service</h2>
        <Field label="Style" htmlFor="style">
          <TextInput
            id="style"
            list="style-options"
            placeholder="e.g. Knotless box braids, or type your own"
            required
            value={style}
            onChange={(e) => setStyle(e.target.value)}
          />
          <datalist id="style-options">
            {STYLES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label="Size">
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Chip key={s} selected={size === s} onClick={() => setSize(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Length">
          <div className="flex flex-wrap gap-2">
            {LENGTHS.map((l) => (
              <Chip
                key={l}
                selected={length === l}
                onClick={() => setLength(l)}
              >
                {l}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Hair">
          <div className="flex flex-wrap gap-2">
            <Chip selected={hairIncluded} onClick={() => setHairIncluded(true)}>
              I provide hair
            </Chip>
            <Chip
              selected={!hairIncluded}
              onClick={() => setHairIncluded(false)}
            >
              Client brings hair
            </Chip>
          </div>
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Price ($)" htmlFor="price">
            <TextInput
              id="price"
              type="number"
              min={1}
              step="1"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field label="Hours" htmlFor="time">
            <TextInput
              id="time"
              type="number"
              min={0.5}
              step="0.5"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </Field>
          <Field label="Deposit ($)" htmlFor="deposit">
            <TextInput
              id="deposit"
              type="number"
              min={1}
              step="1"
              required
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
            />
          </Field>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-card px-4 py-3 text-sm text-cocoa"
          >
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Add service"}
        </Button>
      </form>
    </main>
  );
}
