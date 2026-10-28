import type { SupabaseClient } from "@supabase/supabase-js";

export type SearchResult = {
  braider_id: string;
  full_name: string;
  area_name: string | null;
  distance_miles: number | null;
  travels_to_client: boolean | null;
  license_status: string | null;
  verified_reviews: number;
  avg_rating: number | null;
  from_price_cents: number | null;
  cover_url: string | null;
};

// Braiders sorted by distance from campus; optionally only those who do a texture.
export async function searchBraiders(supabase: SupabaseClient, texture: string | null) {
  const { data, error } = await supabase.rpc("braiders_near_campus", { p_texture: texture });
  if (error) throw error;
  return (data ?? []) as SearchResult[];
}

// Remembers when this search session began, for the "time to book" metric.
export function markSearchStart() {
  if (typeof window === "undefined") return;
  if (!sessionStorage.getItem("kusuka_search_started")) {
    sessionStorage.setItem("kusuka_search_started", new Date().toISOString());
  }
}

export function takeSearchStart() {
  if (typeof window === "undefined") return null;
  const value = sessionStorage.getItem("kusuka_search_started");
  sessionStorage.removeItem("kusuka_search_started");
  return value;
}
