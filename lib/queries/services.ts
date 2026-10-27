import type { SupabaseClient } from "@supabase/supabase-js";

export type Service = {
  id: string;
  braider_id: string;
  style: string;
  size: string | null;
  length: string | null;
  hair_included: boolean;
  price_cents: number;
  duration_min: number;
  deposit_cents: number;
  active: boolean;
};

export type NewService = Omit<Service, "id" | "braider_id" | "active">;
// these are suggestions, the braiders will be typing in their own styles
export const STYLES = [
  "Knotless box braids",
  "Box braids",
  "Cornrows",
  "Fulani braids",
  "Passion twists",
  "Senegalese twists",
  "Goddess braids",
  "Locs retwist",
];
export const SIZES = ["small", "medium", "large", "jumbo"];
export const LENGTHS = ["shoulder", "mid-back", "waist", "butt"];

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
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", serviceId)
    .single();
  if (error) throw error;
  return data as Service;
}

export async function addService(
  supabase: SupabaseClient,
  braiderId: string,
  service: NewService,
) {
  const { error } = await supabase
    .from("services")
    .insert({ ...service, braider_id: braiderId });
  if (error) throw error;
}

export async function removeService(
  supabase: SupabaseClient,
  serviceId: string,
) {
  const { error } = await supabase
    .from("services")
    .update({ active: false })
    .eq("id", serviceId);
  if (error) throw error;
}
