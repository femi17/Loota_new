import type { Metadata } from "next";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Forgot password · Loota" };

export default function ForgotPage() {
  return <ForgotForm />;
}
