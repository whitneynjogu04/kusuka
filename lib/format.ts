export function money(cents: number | null | undefined) {
  if (cents == null) return "-";
  return "$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}";
}

export function hours(minutes: number | null | undefined) {
  if (!minutes) return "-";
  const h = minutes / 60;
  return `${h} ${h === 1 ? "hr" : "hrs"}`;
}
export const BOOKING_FEE_CENTS = 400;
