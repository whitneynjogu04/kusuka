import type { SupabaseClient } from "@supabase/supabase-js";

export type Service = {
  id: string;
  braider_id: string;
  category_id: string | null;
  style: string;
  description: string | null;
  size: string | null;
  length: string | null;
  hair_included: boolean;
  price_cents: number;
  price_type: "fixed" | "starting_at";
  duration_min: number;
  deposit_cents: number;
  active: boolean;
};

export type NewService = Omit<Service, "id" | "braider_id" | "active">;

// Suggestions only: braiders can type anything
export const STYLES = [
  "Knotless box braids", "Box braids", "Cornrows", "Stitch braids", "Fulani braids", "Lemonade braids",
  "Goddess braids", "Boho knotless", "Passion twists", "Senegalese twists", "Kinky twists", "Faux locs",
  "Butterfly locs", "Locs retwist", "Crochet", "Sew-in weave", "Quick weave", "Kids braids",
];
export const SIZES = ["Small", "Smedium", "Medium", "Large", "Jumbo"];
export const LENGTHS = ["Shoulder", "Bra strap", "Mid-back", "Waist", "Butt", "Knee"];

export function priceLabel(s: Pick<Service, "price_cents" | "price_type">) {
  const dollars = `$${(s.price_cents / 100).toFixed(s.price_cents % 100 === 0 ? 0 : 2)}`;
  return s.price_type === "starting_at" ? `from ${dollars}` : dollars;
}

export function durationLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || "—";
}

export async function getServices(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("braider_id", braiderId)
    .eq("active", true)
    .order("style");
  if (error) throw error;
  return (data ?? []) as Service[];
}

export async function getService(supabase: SupabaseClient, serviceId: string) {
  const { data, error } = await supabase.from("services").select("*").eq("id", serviceId).single();
  if (error) throw error;
  return data as Service;
}

// Returns the new service's id so photos can be attached to it.
export async function addService(supabase: SupabaseClient, braiderId: string, service: NewService) {
  const { data, error } = await supabase
    .from("services")
    .insert({ ...service, braider_id: braiderId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function removeService(supabase: SupabaseClient, serviceId: string) {
  const { error } = await supabase.from("services").update({ active: false }).eq("id", serviceId);
  if (error) throw error;
}
