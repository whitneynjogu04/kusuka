"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Bottom navigation bars, so people can move between the main pages from anywhere.
// Pages that use one should add bottom padding (pb-28) so the bar doesn't cover content.

type Item = { href: string; label: string; match: (path: string) => boolean };

const BRAIDER_ITEMS: Item[] = [
  { href: "/braider/dashboard", label: "Home", match: (p) => p.startsWith("/braider/dashboard") },
  { href: "/braider/services", label: "Services", match: (p) => p.startsWith("/braider/services") },
  { href: "/braider/hours", label: "Hours", match: (p) => p.startsWith("/braider/hours") },
  { href: "/braider/join", label: "Profile", match: (p) => p.startsWith("/braider/join") },
];

const CLIENT_ITEMS: Item[] = [
  { href: "/home", label: "Home", match: (p) => p === "/home" },
  { href: "/search", label: "Search", match: (p) => p.startsWith("/search") },
  { href: "/bookings", label: "Bookings", match: (p) => p.startsWith("/bookings") },
];

function Bar({ items, children }: { items: Item[]; children?: React.ReactNode }) {
  const path = usePathname() ?? "";
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t-[1.5px] border-sand bg-beige/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex h-16 max-w-md">
        {items.map((item) => {
          const active = item.match(path);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 items-center justify-center text-xs font-semibold ${
                active ? "text-ink underline decoration-2 underline-offset-8" : "text-mocha"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
        {children}
      </div>
    </nav>
  );
}

export function BraiderNav() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  return (
    <Bar items={BRAIDER_ITEMS}>
      <button
        type="button"
        onClick={async () => {
          await supabase.auth.signOut();
          router.push("/");
        }}
        className="flex flex-1 items-center justify-center text-xs font-semibold text-mocha"
      >
        Log out
      </button>
    </Bar>
  );
}

export function ClientNav() {
  return <Bar items={CLIENT_ITEMS} />;
}
