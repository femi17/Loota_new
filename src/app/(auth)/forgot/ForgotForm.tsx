"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "../actions";
import { FormField, FormMessage, primaryButton } from "@/components/FormField";

/** Forgot password: the email to send a reset link to. */
export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold">Forgot your password?</h1>
      <p className="text-sm text-muted">Enter your account&apos;s email and we&apos;ll send you a link to choose a new one.</p>
      <FormField label="Email" name="email" type="email" autoComplete="email" required />
      <FormMessage error={state?.error} message={state?.message} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Sending…" : "Send me a link"}
      </button>
      <p className="text-center text-sm text-muted">
        Remembered it? <Link href="/login" className="text-gold hover:text-gold-hover">Log in</Link>
      </p>
    </form>
  );
}
