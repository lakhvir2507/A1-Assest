import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import LoginForm from "@/components/LoginForm";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log in — LocalLift AI",
  description: "Log in to your LocalLift AI owner account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const user = await getVerifiedUser();
  if (user) {
    redirect("/onboarding");
  }

  const initialError =
    searchParams.error === "link_expired"
      ? "That confirmation or sign-in link is invalid or has expired. Try logging in or request a new link."
      : undefined;

  return (
    <AuthShell>
      <LoginForm initialError={initialError} />
    </AuthShell>
  );
}
