"use client";

import { useActionState } from "react";
import Link from "next/link";
import { setNewPassword } from "../actions";
import { FormField, FormMessage, primaryButton } from "@/components/FormField";

/** A new password, after the reset email's link signed the player in. */
export function ResetForm() {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-extrabold">Choose a new password</h1>
      <FormField label="New password" name="password" type="password" autoComplete="new-password" required />
      <FormField label="New password again" name="again" type="password" autoComplete="new-password" required />
      <FormMessage error={state?.error} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save and play"}
      </button>
      {state?.error?.includes("expired") && (
        <p className="text-center text-sm text-muted">
          <Link href="/forgot" className="text-gold hover:text-gold-hover">Send me a new link</Link>
        </p>
      )}
    </form>
  );
}
