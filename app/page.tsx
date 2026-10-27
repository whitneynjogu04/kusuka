import Link from "next/link";
import { Blob, BraidMark, Sparkle, Sprig, Swirl } from "@/components/decor";

// Entrance screen: tap anywhere to go to /welcome.
export default function Entrance() {
  return (
    <Link
      href="/welcome"
      aria-label="Enter Kusuka"
      className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-4 overflow-hidden bg-espresso text-cream"
    >
      {/* Decor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <Blob
          size={300}
          className="absolute -right-36 -top-28 text-espresso-soft"
        />
        <Blob
          size={280}
          variant={1}
          className="absolute -bottom-24 -left-40 text-espresso-soft"
        />
        <Sparkle size={23} className="absolute left-10 top-28 text-latte" />
        <Sparkle size={12} className="absolute left-16 top-24 text-caramel" />
        <Sparkle size={16} className="absolute bottom-52 right-11 text-latte" />
        <Swirl width={160} className="absolute -left-6 top-150 text-caramel" />
        <Sprig
          height={120}
          leafFill="#6b4634"
          className="absolute right-6 top-36 rotate-12 text-caramel"
        />
        <Sprig
          height={100}
          leafFill="#6b4634"
          className="absolute bottom-28 left-7 -rotate-12 text-caramel"
        />
      </div>

      {/* Logo */}
      <div className="relative flex h-56 w-56 items-center justify-center">
        <Blob size={224} className="absolute inset-0 text-espresso-soft" />
        <div className="relative">
          <BraidMark width={96} leafFill="#6b4634" className="text-caramel" />
          <Sparkle size={26} className="absolute -right-6 -top-2 text-latte" />
          <Sparkle size={12} className="absolute -right-8 top-6 text-caramel" />
        </div>
      </div>
      <h1 className="font-display font-soft text-6xl font-semibold leading-none">
        kusuka
      </h1>
      <p className="pl-[0.3em] text-xs font-semibold uppercase tracking-[0.3em] text-latte">
        to braid
      </p>
      <p className="absolute bottom-14 text-sm tracking-wide text-latte">
        Tap to enter
      </p>
    </Link>
  );
}
