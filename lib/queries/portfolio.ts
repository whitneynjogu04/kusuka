import type { SupabaseClient } from "@supabase/supabase-js";

export type PortfolioItem = {
  id: string;
  braider_id: string;
  service_id: string | null;
  media_url: string;
  media_type: "photo" | "video";
  style: string | null;
  texture: string | null;
  caption: string | null;
  created_at: string;
};

const MAX_PHOTO_MB = 10;
const MAX_VIDEO_MB = 50;

export async function getPortfolio(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .eq("braider_id", braiderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PortfolioItem[];
}

// Uploads a photo or video into portfolio/<braiderId>/... and records it.
export async function uploadPortfolioItem(
  supabase: SupabaseClient,
  braiderId: string,
  file: File,
  details: { style: string; texture: string | null; caption: string; serviceId?: string | null },
) {
  if (!file.size) throw new Error(`"${file.name}" couldn't be read. Try a JPG, PNG or MP4 saved on your device.`);
  const isVideo = file.type.startsWith("video/");
  const limit = isVideo ? MAX_VIDEO_MB : MAX_PHOTO_MB;
  if (file.size > limit * 1024 * 1024) {
    throw new Error(isVideo ? `Videos must be under ${MAX_VIDEO_MB} MB (about 30 seconds).` : `Photos must be under ${MAX_PHOTO_MB} MB.`);
  }
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-");
  const path = `${braiderId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await supabase.storage.from("portfolio").upload(path, file, { contentType: file.type || "image/jpeg" });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from("portfolio").getPublicUrl(path);
  const { error } = await supabase.from("portfolio_items").insert({
    braider_id: braiderId,
    service_id: details.serviceId ?? null,
    media_url: data.publicUrl,
    media_type: isVideo ? "video" : "photo",
    style: details.style,
    texture: details.texture,
    caption: details.caption || null,
  });
  if (error) throw error;
}

export async function deletePortfolioItem(supabase: SupabaseClient, item: PortfolioItem) {
  const marker = "/portfolio/";
  const path = item.media_url.slice(item.media_url.indexOf(marker) + marker.length);
  await supabase.storage.from("portfolio").remove([path]);
  const { error } = await supabase.from("portfolio_items").delete().eq("id", item.id);
  if (error) throw error;
}
