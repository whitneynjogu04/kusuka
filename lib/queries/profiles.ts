import type { SupabaseClient, User } from "@supabase/supabase-js";

export type Role = "client" | "braider";
export type Profile = { id: string; role: Role; full_name: string };

// Makes sure a signed-in user has a row in `profiles`.
// The name and role chosen at sign-up are kept on the account until then.
export async function ensureProfile(supabase: SupabaseClient, user: User): Promise<Profile> {
  const { data: existing, error } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (existing) return existing as Profile;

  const meta = user.user_metadata ?? {};
  const row: Profile = {
    id: user.id,
    role: meta.role === "braider" ? "braider" : "client",
    full_name: (meta.full_name as string) || user.email || "New user",
  };
  const { error: insertError } = await supabase.from("profiles").insert(row);
  if (insertError) throw insertError;
  return row;
}
