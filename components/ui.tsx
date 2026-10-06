import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

// Shared building blocks in the Kusuka style. Reuse these on every screen.

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" }) {
  const styles =
    variant === "primary"
      ? "bg-cinnamon text-white hover:bg-cocoa"
      : "border-[1.5px] border-ink bg-card text-ink hover:bg-latte";
  return (
    <button
      className={`flex min-h-13 w-full items-center justify-center rounded-xl px-4 font-semibold transition-colors disabled:opacity-60 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Chip({
  selected = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] px-4 text-[15px] transition-colors ${
        selected ? "border-cocoa bg-cocoa text-white" : "border-ink bg-card text-ink hover:bg-latte"
      } ${className}`}
      {...props}
    />
  );
}

export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-mocha">
        {label}
      </label>
      {children}
    </div>
  );
}

export function TextInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-12 w-full rounded-[10px] border-[1.5px] border-toffee bg-card px-3.5 text-[15px] text-ink placeholder:text-mocha/70 focus:border-cinnamon focus:outline-none ${className}`}
      {...props}
    />
  );
}
