"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getServices, type Service } from "@/lib/queries/services";
import { BOOKING_FEE_CENTS, hours, money } from "@/lib/format";
import { Chip } from "@/components/ui";
import { Sparkle } from "@/components/decor";

const unique = (values: (string | null)[]) => [
  ...new Set(values.filter((v): v is string => Boolean(v))),
];

// Style builder: pick style, size, length and hair; see the exact price, time and deposit.
export default function QuoteBuilder({ braiderId }: { braiderId: string }) {
  const [supabase] = useState(() => createClient());
  const [services, setServices] = useState<Service[]>([]);
  const [braiderName, setBraiderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [style, setStyle] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [length, setLength] = useState<string | null>(null);
  const [hairIncluded, setHairIncluded] = useState<boolean | null>(null);

  useEffect(() => {
    Promise.all([
      getServices(supabase, braiderId),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", braiderId)
        .maybeSingle(),
    ])
      .then(([rows, profile]) => {
        setServices(rows);
        setBraiderName(profile.data?.full_name ?? "this braider");
        if (rows[0]) {
          setStyle(rows[0].style);
          setSize(rows[0].size);
          setLength(rows[0].length);
          setHairIncluded(rows[0].hair_included);
        }
      })
      .finally(() => setLoading(false));
  }, [supabase, braiderId]);

  // Options narrow as you choose, so every combination shown actually exists
  const styles = unique(services.map((s) => s.style));
  const forStyle = services.filter((s) => s.style === style);
  const sizes = unique(forStyle.map((s) => s.size));
  const forSize = forStyle.filter((s) => s.size === size);
  const lengths = unique(forSize.map((s) => s.length));
  const forLength = forSize.filter((s) => s.length === length);
  const hairOptions = [...new Set(forLength.map((s) => s.hair_included))];

  const match = forLength.find((s) => s.hair_included === hairIncluded) ?? null;

  function pickStyle(value: string) {
    setStyle(value);
    const first = services.find((s) => s.style === value);
    setSize(first?.size ?? null);
    setLength(first?.length ?? null);
    setHairIncluded(first?.hair_included ?? null);
  }
  function pickSize(value: string) {
    setSize(value);
    const first = forStyle.find((s) => s.size === value);
    setLength(first?.length ?? null);
    setHairIncluded(first?.hair_included ?? null);
  }
  function pickLength(value: string) {
    setLength(value);
    const first = forSize.find((s) => s.length === value);
    setHairIncluded(first?.hair_included ?? null);
  }

  if (loading)
    return (
      <main className="flex min-h-dvh items-center justify-center text-mocha">
        Loading…
      </main>
    );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-12 pt-10">
      <Link
        href="/search"
        className="text-sm text-cocoa underline underline-offset-4"
      >
        Back to search
      </Link>
      <h1 className="font-display font-soft text-3xl font-semibold leading-tight">
        Build your style with {braiderName}
      </h1>

      {services.length === 0 ? (
        <p className="rounded-xl bg-latte px-4 py-3 text-cocoa">
          This braider hasn&apos;t added prices yet.
        </p>
      ) : (
        <>
          <Group label="Style">
            {styles.map((s) => (
              <Chip key={s} selected={style === s} onClick={() => pickStyle(s)}>
                {s}
              </Chip>
            ))}
          </Group>
          <Group label="Size">
            {sizes.map((s) => (
              <Chip key={s} selected={size === s} onClick={() => pickSize(s)}>
                {s}
              </Chip>
            ))}
          </Group>
          <Group label="Length">
            {lengths.map((l) => (
              <Chip
                key={l}
                selected={length === l}
                onClick={() => pickLength(l)}
              >
                {l}
              </Chip>
            ))}
          </Group>
          <Group label="Hair">
            {hairOptions.map((h) => (
              <Chip
                key={String(h)}
                selected={hairIncluded === h}
                onClick={() => setHairIncluded(h)}
              >
                {h ? "Braider provides hair" : "I bring hair"}
              </Chip>
            ))}
          </Group>

          {match && (
            <div className="flex flex-col gap-4 rounded-2xl bg-latte p-5">
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Price" value={money(match.price_cents)} />
                <Stat label="Time" value={hours(match.duration_min)} />
                <Stat
                  label="Deposit"
                  value={money(match.deposit_cents)}
                  accent
                />
              </div>
              <p className="text-sm text-cocoa">
                Pay the deposit + {money(BOOKING_FEE_CENTS)} booking fee now;
                the rest goes to the braider on the day.
              </p>
            </div>
          )}

          {match && (
            <Link
              href={`/braiders/${braiderId}/book?service=${match.id}`}
              className="relative flex min-h-13 items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
            >
              Choose a time
              <Sparkle size={14} className="absolute right-5 text-latte" />
            </Link>
          )}
        </>
      )}
    </main>
  );
}

function Group({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-mocha">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-mocha">{label}</span>
      <span
        className={`text-xl font-bold ${accent ? "text-cinnamon" : "text-ink"}`}
      >
        {value}
      </span>
    </div>
  );
}
