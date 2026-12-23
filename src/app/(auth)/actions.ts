"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

export type AuthState = { error?: string; message?: string } | undefined;

const HUNTER_NAME = /^[A-Za-z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * How many times a password has turned up in data breaches (security audit, 9 Nov 2026: Supabase's own check is a
 * dashboard setting). Have I Been Pwned's range search, the one Supabase uses: only the first 5 characters of the
 * password's SHA-1 leave the server, never the password. Null when the service doesn't answer (sign-up goes on).
 */
async function timesBreached(password: string): Promise<number | null> {
  const sha = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha.slice(0, 5)}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    for (const line of (await res.text()).split("\n")) {
      const [suffix, count] = line.trim().split(":");
      if (suffix === sha.slice(5)) return Number(count) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const username = String(formData.get("username") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!HUNTER_NAME.test(username)) return { error: "Hunter name must be 3–20 letters, numbers or underscores." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (((await timesBreached(password)) ?? 0) > 0) {
    return { error: "That password has appeared in a data breach elsewhere, so it isn't safe. Choose a different one." };
  }

  const supabase = await createClient();

  const { data: available, error: checkError } = await supabase.rpc("username_available", { name: username });
  if (checkError) return { error: "Couldn't check that hunter name. Please try again." };
  if (!available) return { error: "That hunter name isn't available. Try another." };

  const origin = authOrigin((await headers()).get("origin") ?? "");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      emailRedirectTo: `${origin}/auth/confirm?next=/onboarding`,
    },
  });
  if (error) return { error: error.message };

  // With email confirmation switched off, Supabase signs the player in straight away.
  if (data.session) redirect("/onboarding");

  return { message: `We've sent a confirmation link to ${email}. Open it to activate your hunter.` };
}

export async function logIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      error: /confirm/i.test(error.message)
        ? "Please confirm your email first. Check your inbox for the link."
        : "Wrong email or password.",
    };
  }

  redirect(next);
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/**
 * Where an email link may send the player back to. Supabase only sends players to addresses on its list (Authentication →
 * URL Configuration), and www.playloota.com wasn’t on it, so every reset link fell back to the home page, with nowhere
 * to type a new password (owner, 23 Dec 2026). playloota.com is on the list and forwards to www, path and all.
 */
function authOrigin(origin: string) {
  return origin.replace(/^https:\/\/www\.playloota\.com$/, "https://playloota.com");
}
/**
 * "Forgot password?" (owner, 4 Dec 2026, with the Supabase email templates): emails a link that signs the player in
 * and opens /reset-password. Always the same answer, so nobody can find out which emails have accounts.
 */
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  const supabase = await createClient();
  const origin = authOrigin((await headers()).get("origin") ?? "");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=/reset-password` });
  if (error && /rate|seconds/i.test(error.message)) return { error: "Please wait a minute before asking for another link." };
  return { message: `If ${email} has a Loota account, we've sent it a link to choose a new password. Check your inbox (and spam).` };
}

/** The new password, from /reset-password (the email's link signed the player in). */
export async function setNewPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== again) return { error: "The two passwords don't match." };
  if (((await timesBreached(password)) ?? 0) > 0) {
    return { error: "That password has appeared in a data breach elsewhere, so it isn't safe. Choose a different one." };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return { error: "This reset link has expired. Ask for a new one from the login page." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: /different from the old/i.test(error.message) ? "Choose a password different from your old one." : error.message };
  redirect("/lobby");
}
