"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ensureProfile, type Role } from "@/lib/queries/profiles";
import { isBraider } from "@/lib/queries/braiders";
import { Button, Chip, Field, TextInput } from "@/components/ui";
import { Blob, BraidMark, Sparkle } from "@/components/decor";

export default function LoginForm({
  startAsBraider = false,
}: {
  startAsBraider?: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [mode, setMode] = useState<"signin" | "signup">(
    startAsBraider ? "signup" : "signin",
  );
  const [role, setRole] = useState<Role>(startAsBraider ? "braider" : "client");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function goNext() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const profile = await ensureProfile(supabase, user);
    if (profile.role !== "braider") return router.push("/home");
    // Braiders who finished setting up go to their dashboard; new ones finish joining first.
    router.push((await isBraider(supabase, user.id)) ? "/braider/dashboard" : "/braider/join");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, role } },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email to confirm your account, then sign in.");
          setMode("signin");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
      await goNext();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "That didn't work. Check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative isolate min-h-dvh overflow-hidden px-6 pb-10 pt-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob size={230} className="absolute -right-28 -top-24 text-latte" />
        <Blob
          size={200}
          variant={1}
          className="absolute -bottom-10 -left-28 text-sand"
        />
        <Sparkle size={24} className="absolute right-8 top-32 text-cinnamon" />
        <Sparkle size={12} className="absolute right-16 top-28 text-caramel" />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-7">
        <Link href="/" className="flex items-center gap-2 self-start">
          <BraidMark width={20} leafFill="#e6d5c1" className="text-cinnamon" />
          <span className="font-display font-soft text-2xl font-semibold text-cocoa">
            kusuka
          </span>
        </Link>

        <h1 className="font-display font-soft text-4xl font-semibold leading-tight">
          {mode === "signin" ? "Welcome back" : "Create your account"}
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {mode === "signup" && (
            <>
              <Field label="I'm here to">
                <div className="flex flex-wrap gap-2">
                  <Chip
                    selected={role === "client"}
                    onClick={() => setRole("client")}
                  >
                    Book a braider
                  </Chip>
                  <Chip
                    selected={role === "braider"}
                    onClick={() => setRole("braider")}
                  >
                    Offer my braiding
                  </Chip>
                </div>
              </Field>
              <Field label="Your name" htmlFor="name">
                <TextInput
                  id="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
              </Field>
            </>
          )}
          <Field label="Email" htmlFor="email">
            <TextInput
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <TextInput
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
            />
          </Field>

          {message && (
            <p
              role="alert"
              className="rounded-xl bg-latte px-4 py-3 text-sm text-cocoa"
            >
              {message}
            </p>
          )}

          <Button type="submit" disabled={busy}>
            {busy
              ? "One moment…"
              : mode === "signin"
                ? "Sign in"
                : "Create account"}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setMessage(null);
          }}
          className="min-h-11 text-sm text-cocoa underline underline-offset-4"
        >
          {mode === "signin"
            ? "New to Kusuka? Create an account"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
