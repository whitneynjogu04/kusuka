import Link from "next/link";
import { Blob, BraidMark, Sparkle, Sprig, Swirl } from "@/components/decor";

const points = [
  {
    title: "Verified by hair like yours",
    body: "Reviews only from real clients, tagged by curl type.",
  },
  {
    title: "Hidden gems, found",
    body: "Skilled braiders available at your convenience.",
  },
  {
    title: "Made for all",
    body: "Braid days, clear prices, and braiders who come to you.",
  },
];

export default function Welcome() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-espresso px-7 pb-7 pt-16 text-cream">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob
          size={260}
          className="absolute -right-32 -top-28 text-espresso-soft"
        />
        <Blob
          size={230}
          variant={1}
          className="absolute -bottom-16 -left-36 text-espresso-soft"
        />
        <Sparkle size={30} className="absolute right-10 top-36 text-latte" />
        <Sparkle size={15} className="absolute right-20 top-32 text-caramel" />
        <Swirl width={150} className="absolute -right-5 top-52 text-caramel" />
        <Sprig
          height={120}
          leafFill="#6b4634"
          className="absolute bottom-44 right-4 rotate-12 text-caramel"
        />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-7">
        <div className="flex flex-col gap-3">
          <BraidMark width={34} leafFill="#6b4634" className="text-caramel" />
          <h1 className="font-display font-soft text-5xl font-semibold leading-none">
            kusuka
          </h1>
          <p className="font-display text-2xl italic leading-snug text-latte">
            Find a braider who does hair like yours.
          </p>
        </div>

        <ul className="mt-2 flex flex-col gap-5">
          {points.map((p) => (
            <li key={p.title} className="flex gap-3.5">
              <span className="mt-1 h-5 w-5 flex-none rounded-full bg-cream" />
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-xl italic">{p.title}</h2>
                <p className="text-sm leading-relaxed text-latte">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex-1" />

        <div className="flex flex-col gap-3">
          <Link
            href="/home"
            className="flex min-h-13 items-center justify-center rounded-xl bg-cream font-semibold text-espresso"
          >
            Get started
          </Link>
          <Link
            href="/login?as=braider"
            className="flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-cream font-semibold"
          >
            I&apos;m a braider
          </Link>
          <Link
            href="/login"
            className="flex min-h-11 items-center justify-center text-sm underline underline-offset-4"
          >
            Already have an account? Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
