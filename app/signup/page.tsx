import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import SignupForm from "@/components/SignupForm";
import { getVerifiedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create your account — LocalLift AI",
  description: "Create a LocalLift AI account for your local business.",
};

export default async function SignupPage() {
  const user = await getVerifiedUser();
  if (user) {
    redirect("/onboarding");
  }

  return (
    <AuthShell>
      <SignupForm />
    </AuthShell>
  );
}
