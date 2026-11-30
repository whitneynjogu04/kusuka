"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DAYS,
  formatTime,
  getBlockedDays,
  getHours,
  upcomingDays,
  type DayHours,
} from "@/lib/queries/hours";

// A braider's weekly hours and upcoming days off, for clients choosing a time.
// Times are New York time, the same rule the booking check uses (013_booking_hours.sql).
export function BraiderHours({
  supabase,
  braiderId,
  compact = false,
}: {
  supabase: SupabaseClient;
  braiderId: string;
  compact?: boolean;
}) {
  const [days, setDays] = useState<DayHours[] | null>(null);
  const [off, setOff] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getHours(supabase, braiderId)
      .then((h) => alive && setDays(h))
      .catch(() => alive && setFailed(true));
    // Days off need migration 014 to be readable; without it this is just empty.
    getBlockedDays(supabase, braiderId)
      .then((d) => alive && setOff(upcomingDays(d)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [supabase, braiderId]);

  if (failed) return <p className="text-sm text-mocha">Couldn&apos;t load hours.</p>;
  if (!days) return <p className="text-sm text-mocha">Loading hours…</p>;
  if (!days.some((d) => d.open)) {
    return (
      <p className="rounded-xl bg-card px-4 py-3 text-sm text-mocha">
        This braider hasn&apos;t set their hours yet, so they can&apos;t take bookings.
      </p>
    );
  }

  // Monday first reads more naturally for a week.
  const week = [...days.slice(1), days[0]];

  return (
    <div
      aria-label="Available hours"
      className={`flex flex-col gap-2 ${compact ? "text-sm" : "text-[15px]"}`}
    >
      <ul className="flex flex-col rounded-xl border-[1.5px] border-sand bg-card px-4 py-1">
        {week.map((d) => (
          <li
            key={d.weekday}
            className="flex items-center justify-between gap-3 border-b border-sand py-2 last:border-b-0"
          >
            <span className={d.open ? "font-semibold" : "text-mocha"}>
              {compact ? DAYS[d.weekday].slice(0, 3) : DAYS[d.weekday]}
            </span>
            <span className={d.open ? "" : "text-mocha"}>
              {d.open ? `${formatTime(d.start)} – ${formatTime(d.end)}` : "Closed"}
            </span>
          </li>
        ))}
      </ul>
      {off.length > 0 && (
        <p className="text-sm text-cocoa">
          <span className="font-semibold">Days off: </span>
          {off
            .slice(0, 6)
            .map((d) =>
              new Date(`${d}T12:00:00`).toLocaleDateString([], {
                weekday: "short",
                month: "short",
                day: "numeric",
              }),
            )
            .join(", ")}
          {off.length > 6 ? ` and ${off.length - 6} more` : ""}
        </p>
      )}
      <p className="text-xs text-mocha">Times are New York time. Your whole appointment has to fit inside these hours.</p>
    </div>
  );
}
