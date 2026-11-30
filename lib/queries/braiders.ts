import type { SupabaseClient } from "@supabase/supabase-js";

export type WorkLocation = "salon" | "home" | "mobile";
export type LicenseStatus =
  | "licensed"
  | "in_training"
  | "unlicensed"
  | "unknown";

export type BraiderOnboarding = {
  full_name: string;
  bio: string;
  work_location: WorkLocation;
  travels_to_client: boolean;
  travel_radius_miles: number | null;
  license_status: LicenseStatus;
  zip_code: string;
  phone: string;
  textures: string[];
};

export type MyBraider = BraiderOnboarding & {
  profile_photo_url: string | null;
};

// True once the user has a braider record (made in /braider/join).
export async function isBraider(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from("braiders")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  return Boolean(data);
}

// Where a braider-only page should send this user, or null if they may stay.
// Clients go back to their home page (not the join form, which would turn them
// into a braider); braiders who haven't finished joining go to the join form.
export async function braiderPageRedirect(supabase: SupabaseClient, userId: string) {
  const [{ data: profile }, onboarded] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
    isBraider(supabase, userId),
  ]);
  if (profile?.role !== "braider") return "/home";
  return onboarded ? null : "/braider/join";
}

// Loads a braider's own details so onboarding can double as "Edit my profile".
export async function getMyBraider(
  supabase: SupabaseClient,
  userId: string,
): Promise<MyBraider | null> {
  const [{ data: b }, { data: p }, { data: c }, { data: t }] =
    await Promise.all([
      supabase.from("braiders").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("braider_contacts")
        .select("phone")
        .eq("braider_id", userId)
        .maybeSingle(),
      supabase
        .from("braider_textures")
        .select("texture")
        .eq("braider_id", userId),
    ]);
  if (!b) return null;
  return {
    full_name: p?.full_name ?? "",
    bio: b.bio ?? "",
    work_location: b.work_location ?? "salon",
    travels_to_client: Boolean(b.travels_to_client),
    travel_radius_miles: b.travel_radius_miles,
    license_status: b.license_status ?? "unknown",
    zip_code: b.zip_code ?? "",
    phone: c?.phone ?? "",
    textures: (t ?? []).map((r) => r.texture as string),
    profile_photo_url: b.profile_photo_url ?? null,
  };
}

// Saves onboarding. The phone goes to the PRIVATE braider_contacts table,
// which only clients with a paid, accepted booking can read.
export async function saveBraiderOnboarding(
  supabase: SupabaseClient,
  userId: string,
  form: BraiderOnboarding,
) {
  const { textures, phone, full_name, ...details } = form;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ role: "braider", full_name })
    .eq("id", userId);
  if (profileError) throw profileError;

  const { error } = await supabase
    .from("braiders")
    .upsert({ id: userId, ...details });
  if (error) throw error;

  const { error: contactError } = await supabase
    .from("braider_contacts")
    .upsert({ braider_id: userId, phone });
  if (contactError) throw contactError;

  const { error: clearError } = await supabase
    .from("braider_textures")
    .delete()
    .eq("braider_id", userId);
  if (clearError) throw clearError;
  if (textures.length > 0) {
    const { error: texError } = await supabase
      .from("braider_textures")
      .insert(textures.map((texture) => ({ braider_id: userId, texture })));
    if (texError) throw texError;
  }
}

// Uploads the profile photo into portfolio/<userId>/ and saves its link.
export async function uploadProfilePhoto(
  supabase: SupabaseClient,
  userId: string,
  file: File,
) {
  if (!file.size)
    throw new Error(
      "That photo is empty. Pick a JPG or PNG saved on your computer.",
    );
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Profile photo must be under 10 MB.");

  const ext =
    (file.name.split(".").pop() || "jpg")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/profile-${Date.now()}.${ext}`;

  // Read the actual bytes and send them as a Blob
  const bytes = await file.arrayBuffer();
  const body = new Blob([bytes], { type: file.type || "image/jpeg" });
  console.log("Uploading", path, "bytes:", bytes.byteLength); // temporary check

  const { error: uploadError } = await supabase.storage
    .from("portfolio")
    .upload(path, body, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from("portfolio").getPublicUrl(path);
  const { error } = await supabase
    .from("braiders")
    .update({ profile_photo_url: data.publicUrl })
    .eq("id", userId);
  if (error) throw error;
  return data.publicUrl;
}

// Returns the braider's phone only if this client has a confirmed/completed booking.
export async function getBraiderContact(
  supabase: SupabaseClient,
  braiderId: string,
) {
  const { data } = await supabase
    .from("braider_contacts")
    .select("phone")
    .eq("braider_id", braiderId)
    .maybeSingle();
  return data?.phone ?? null;
}

// Deletes the braider's profile photo file and clears it from their profile.
export async function removeProfilePhoto(
  supabase: SupabaseClient,
  userId: string,
  url: string,
) {
  const marker = "/portfolio/";
  const path = url.slice(url.indexOf(marker) + marker.length);
  await supabase.storage.from("portfolio").remove([path]);
  const { error } = await supabase
    .from("braiders")
    .update({ profile_photo_url: null })
    .eq("id", userId);
  if (error) throw error;
}
