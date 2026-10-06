"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui";
import { BraidMark } from "@/components/decor";

// Placeholder home: confirms sign-in works. Search replaces this Oct 10–11.
export default function HomePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return router.replace("/login");
      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", data.user.id).maybeSingle();
      setName(profile?.full_name ?? data.user.email ?? "");
    });
  }, [supabase, router]);

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 pt-12">
      <div className="flex items-center gap-2">
        <BraidMark width={20} leafFill="#e6d5c1" className="text-cinnamon" />
        <span className="font-display font-soft text-2xl font-semibold text-cocoa">kusuka</span>
      </div>
      <h1 className="font-display font-soft text-4xl font-semibold leading-tight">
        {name ? `Hi, ${name}` : "Loading…"}
      </h1>
      <p className="text-mocha">You&apos;re signed in. Braider search arrives here next.</p>
      <Button variant="outline" onClick={signOut}>
        Sign out
      </Button>
    </main>
  );
}
