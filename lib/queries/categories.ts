import type { SupabaseClient } from "@supabase/supabase-js";

export type Category = { id: string; braider_id: string; name: string; position: number };

export async function getCategories(supabase: SupabaseClient, braiderId: string) {
  const { data, error } = await supabase
    .from("service_categories")
    .select("id, braider_id, name, position")
    .eq("braider_id", braiderId)
    .order("position")
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function addCategory(supabase: SupabaseClient, braiderId: string, name: string, position: number) {
  const { data, error } = await supabase
    .from("service_categories")
    .insert({ braider_id: braiderId, name, position })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function renameCategory(supabase: SupabaseClient, id: string, name: string) {
  const { error } = await supabase.from("service_categories").update({ name }).eq("id", id);
  if (error) throw error;
}

// Services in a deleted category move to "Other services" (category_id becomes empty).
export async function deleteCategory(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("service_categories").delete().eq("id", id);
  if (error) throw error;
}

export async function moveServiceToCategory(supabase: SupabaseClient, serviceId: string, categoryId: string | null) {
  const { error } = await supabase.from("services").update({ category_id: categoryId }).eq("id", serviceId);
  if (error) throw error;
}
