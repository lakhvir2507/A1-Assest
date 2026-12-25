import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Set a new password — LocalLift AI",
  description: "Choose a new password for your LocalLift AI account.",
};

export default async function ResetPasswordPage() {
  const user = await getVerifiedUser();

  if (!user) {
    return (
      <AuthShell>
        <div className="auth-panel-in">
          <h1 className="auth-heading">Reset link expired</h1>
          <p className="auth-subtext">
            This password reset link is invalid or has already expired. Request
            a new reset email to continue.
          </p>
          <div style={{ marginTop: 24 }}>
            <Link href="/forgot-password" className="btn btn-solid auth-submit">
              Request a new reset link
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <ResetPasswordForm />
    </AuthShell>
  );
}
