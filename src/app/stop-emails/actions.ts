"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { stopTokenOk } from "@/lib/reminders";

/** The button on /stop-emails: switches the player's hunt reminders off (profiles.email_reminders). */
export async function stopReminders(formData: FormData) {
  const u = String(formData.get("u") ?? "");
  const t = String(formData.get("t") ?? "");
  if (!stopTokenOk(u, t)) redirect("/stop-emails");
  await createAdminClient().from("profiles").update({ email_reminders: false }).eq("id", u);
  redirect(`/stop-emails?u=${u}&t=${encodeURIComponent(t)}&done=1`);
}
