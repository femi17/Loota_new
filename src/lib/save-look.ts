import { isValidLook } from "@/lib/avatar";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Validate a look sent from a form (as JSON) and save it to the player's profile. */
export async function saveLookFromForm(supabase: Supabase, playerId: string, formData: FormData) {
  let look: unknown;
  try {
    look = JSON.parse(String(formData.get("look") ?? ""));
  } catch {
    return "Something went wrong with your look. Please try again.";
  }
  if (!isValidLook(look)) return "Pick an option for every part of your look.";

  // The database refuses a look another hunter already wears (profiles.look_key, owner 4 Dec 2026: "they can never
  // look alike")
  const { error } = await supabase.from("profiles").update({ avatar: look }).eq("id", playerId);
  if (error?.code === "23505") return "Another hunter already looks exactly like this. Change any one thing (a colour, your hair, your top) and save again.";
  return error ? "Couldn't save your look. Please try again." : null;
}
