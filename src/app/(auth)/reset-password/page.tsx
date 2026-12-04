import type { Metadata } from "next";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "New password · Loota" };

export default function ResetPasswordPage() {
  return <ResetForm />;
}
