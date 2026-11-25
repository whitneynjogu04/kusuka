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

export async function getPortfolio(
  supabase: SupabaseClient,
  braiderId: string,
) {
  const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .eq("braider_id", braiderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PortfolioItem[];
}

export async function uploadPortfolioItem(
  supabase: SupabaseClient,
  braiderId: string,
  file: File,
  details: {
    style: string;
    texture: string | null;
    caption: string;
    serviceId?: string | null;
  },
) {
  if (!file.size)
    throw new Error(
      `"${file.name}" is empty. Pick a JPG or PNG saved on your computer.`,
    );
  const isVideo = file.type.startsWith("video/");
  const limit = isVideo ? 50 : 10;
  if (file.size > limit * 1024 * 1024) {
    throw new Error(
      isVideo ? "Videos must be under 50 MB." : "Photos must be under 10 MB.",
    );
  }

  const ext = (file.name.split(".").pop() || (isVideo ? "mp4" : "jpg"))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const path = `${braiderId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  // Send the real bytes as a Blob, not the File object
  const bytes = await file.arrayBuffer();
  const body = new Blob([bytes], {
    type: file.type || (isVideo ? "video/mp4" : "image/jpeg"),
  });

  const { error: uploadError } = await supabase.storage
    .from("portfolio")
    .upload(path, body, { contentType: body.type, upsert: false });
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

export async function deletePortfolioItem(
  supabase: SupabaseClient,
  item: PortfolioItem,
) {
  const marker = "/portfolio/";
  const path = item.media_url.slice(
    item.media_url.indexOf(marker) + marker.length,
  );
  await supabase.storage.from("portfolio").remove([path]);
  const { error } = await supabase
    .from("portfolio_items")
    .delete()
    .eq("id", item.id);
  if (error) throw error;
}
