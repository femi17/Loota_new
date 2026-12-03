"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlayer } from "@/lib/player";

async function owner() {
  const player = await getPlayer();
  if (!player?.isAdmin) redirect("/lobby");
}
const back = (message: string, error = false, q = ""): never =>
  redirect(`/admin/questions?${error ? "error" : "message"}=${encodeURIComponent(message)}${q ? `&q=${encodeURIComponent(q)}` : ""}`);

/** Tonight's swap, now: retire the most-served questions and top every category up from its stock. */
export async function swapNow() {
  await owner();
  const { data, error } = await createAdminClient().rpc("rotate_questions");
  if (error) back(`Couldn't swap: ${error.message}`, true);
  const moved = Object.entries((data ?? {}) as Record<string, { retired: number; released: number }>);
  const retired = moved.reduce((n, [, v]) => n + v.retired, 0);
  const released = moved.reduce((n, [, v]) => n + v.released, 0);
  revalidatePath("/admin/questions");
  back(`Swapped: ${retired} retired, ${released} new in play.`);
}

/** Take a question out of play for good (wrong, unclear, or not right for Loota): kept, never served again. */
export async function retireQuestion(form: FormData) {
  await owner();
  const id = Number(form.get("id"));
  const q = String(form.get("q") ?? "");
  if (!Number.isInteger(id) || id <= 0) back("Unknown question.", true, q);
  const { data } = await createAdminClient()
    .from("trial_questions")
    .update({ status: "retired", retired_at: new Date().toISOString() })
    .eq("id", id)
    .neq("status", "retired")
    .select("id");
  revalidatePath("/admin/questions");
  back(data?.length ? "Retired: it won't be asked again." : "It was already retired.", !data?.length, q);
}
