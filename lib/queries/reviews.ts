import type { SupabaseClient } from "@supabase/supabase-js";

export type BraiderReview = {
  id: string;
  rating: number;
  client_texture: string | null;
  comment: string | null;
  created_at: string;
};

export type ReviewDispute = {
  id: string;
  review_id: string;
  reason: string;
  status: "open" | "kept" | "removed";
  resolution_note: string | null;
  created_at: string;
};

// The braider's visible reviews (reviews removed after a dispute aren't returned).
export async function getBraiderReviews(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("reviews")
    .select("id, rating, client_texture, comment, created_at")
    .eq("braider_id", braiderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as BraiderReview[];
}

// The braider's own disputes (the database only returns theirs).
export async function getMyDisputes(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("review_disputes")
    .select("id, review_id, reason, status, resolution_note, created_at")
    .eq("braider_id", braiderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReviewDispute[];
}

export const DISPUTE_MIN = 10;
export const DISPUTE_MAX = 1000;

export async function disputeReview(
  supabase: SupabaseClient,
  braiderId: string,
  reviewId: string,
  reason: string,
) {
  const text = reason.trim();
  if (text.length < DISPUTE_MIN) {
    throw new Error(`Tell us a little more (at least ${DISPUTE_MIN} characters).`);
  }
  if (text.length > DISPUTE_MAX) {
    throw new Error(`Keep it under ${DISPUTE_MAX} characters.`);
  }
  const { error } = await supabase
    .from("review_disputes")
    .insert({ review_id: reviewId, braider_id: braiderId, reason: text });
  if (error) {
    if (error.code === "23505") throw new Error("You've already disputed this review.");
    if (error.code === "42P01" || error.code === "PGRST205") {
      throw new Error("Disputes aren't switched on yet. Try again later.");
    }
    throw error;
  }
}
