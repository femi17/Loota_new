"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function joinHunt(formData: FormData) {
  const hunt = String(formData.get("hunt") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(hunt)) redirect("/lobby");
  const supabase = await createClient();
  const { data } = await supabase.rpc("join_hunt", { p_hunt: hunt });
  if (!(data as { ok: boolean } | null)?.ok) redirect("/lobby");
  // On the broadcast map from the moment they join (owner, 19 Dec 2026: "shows live update if a new user joins"). Every
  // join comes through here (the lobby, and the game's own Join while in free roam). A hunter already in the game keeps
  // where they are now (never overwritten); one who has never opened the map starts at home (a public spot, never an
  // address). Home itself is never touched: the Orb of Return sends them back to it.
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (uid) {
    const admin = createAdminClient();
    const { data: me } = await admin.from("profiles").select("home_lng, home_lat").eq("id", uid).maybeSingle();
    if (me?.home_lng != null && me.home_lat != null)
      await admin.from("player_positions").upsert({ user_id: uid, lng: me.home_lng, lat: me.home_lat }, { onConflict: "user_id", ignoreDuplicates: true });
  }
  redirect(`/play?hunt=${hunt}`);
}
