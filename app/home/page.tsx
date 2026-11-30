"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ClientNav } from "@/components/AppNav";
import { Button } from "@/components/ui";
import { BraidMark } from "@/components/decor";

export default function HomePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<{
    full_name: string;
    role: string;
  } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login");
      const { data: row } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", data.user.id)
        .maybeSingle();
      if (row?.role === "braider") return router.replace("/braider/dashboard"); // braiders get rerouted to the dashboard
      setProfile(row ?? { full_name: data.user.email ?? "", role: "client" });
    });
  }, [supabase, router]);

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <>
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pb-28 pt-12">
      <div className="flex items-center gap-2">
        <BraidMark width={20} leafFill="#e6d5c1" className="text-cinnamon" />
        <span className="font-display font-soft text-2xl font-semibold text-cocoa">
          kusuka
        </span>
      </div>
      <h1 className="font-display font-soft text-4xl font-semibold leading-tight">
        {profile ? `Hi, ${profile.full_name}` : "Loading…"}
      </h1>
      <Link
        href="/search"
        className="flex min-h-13 items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
      >
        Find a braider
      </Link>
      <Link
        href="/bookings"
        className="flex min-h-13 items-center justify-center rounded-xl bg-cinnamon font-semibold text-white"
      >
        My bookings
      </Link>
      <Button variant="outline" onClick={signOut}>
        Sign out
      </Button>
    </main>
      <ClientNav />
    </>
  );
}
