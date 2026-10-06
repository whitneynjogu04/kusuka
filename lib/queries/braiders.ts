import type { SupabaseClient } from "@supabase/supabase-js";

export type WorkLocation = "salon" | "home" | "mobile";
export type LicenseStatus = "licensed" | "in_training" | "unlicensed" | "unknown";

export type BraiderOnboarding = {
  bio: string;
  work_location: WorkLocation;
  travels_to_client: boolean;
  travel_radius_miles: number | null;
  license_status: LicenseStatus;
  phone: string;
  textures: string[];
};

// Saves the braider onboarding form. The phone goes to the private
// braider_contacts table, so it never appears on the public profile.
export async function saveBraiderOnboarding(supabase: SupabaseClient, userId: string, form: BraiderOnboarding) {
  const { textures, phone, ...details } = form;

  const { error: roleError } = await supabase.from("profiles").update({ role: "braider" }).eq("id", userId);
  if (roleError) throw roleError;

  const { error } = await supabase.from("braiders").upsert({ id: userId, ...details });
  if (error) throw error;

  const { error: contactError } = await supabase.from("braider_contacts").upsert({ braider_id: userId, phone });
  if (contactError) throw contactError;

  const { error: clearError } = await supabase.from("braider_textures").delete().eq("braider_id", userId);
  if (clearError) throw clearError;

  if (textures.length > 0) {
    const { error: texError } = await supabase
      .from("braider_textures")
      .insert(textures.map((texture) => ({ braider_id: userId, texture })));
    if (texError) throw texError;
  }
}

// Returns the braider's phone only if this client has a confirmed or
// completed booking with them; otherwise null (the database blocks it).
export async function getBraiderContact(supabase: SupabaseClient, braiderId: string) {
  const { data } = await supabase.from("braider_contacts").select("phone").eq("braider_id", braiderId).maybeSingle();
  return data?.phone ?? null;
}
