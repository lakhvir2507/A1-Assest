import type { Metadata } from "next";
import AuthShell from "@/components/AuthShell";
import ForgotPasswordForm from "@/components/ForgotPasswordForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset your password — LocalLift AI",
  description: "Request a password reset email for LocalLift AI.",
};

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const initialError =
    searchParams.error === "link_expired"
      ? "That password reset link is invalid or has expired. Enter your email to request a fresh link."
      : undefined;

  return (
    <AuthShell>
      <ForgotPasswordForm initialError={initialError} />
    </AuthShell>
  );
}
