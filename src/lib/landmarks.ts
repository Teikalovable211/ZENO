import { supabase } from "@/lib/supabase";
import type { Landmark } from "@/types/trip";

export async function fetchLandmarks(): Promise<Landmark[]> {
  const { data, error } = await supabase
    .from("landmarks")
    .select("*")
    .eq("status", "approved")
    .order("name");

  if (error) throw new Error(error.message);
  return (data ?? []) as Landmark[];
}

export function searchLandmarks(landmarks: Landmark[], query: string): Landmark[] {
  const q = query.trim().toLowerCase();
  if (!q) return landmarks.slice(0, 8);
  return landmarks.filter((l) => l.name.toLowerCase().includes(q)).slice(0, 8);
}
