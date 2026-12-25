import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";
import type { BusinessRow } from "@/lib/business/profile";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import SignOutButton from "@/components/SignOutButton";
import "./onboarding.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Set up your business — LocalLift AI",
  description: "Verified owner account onboarding for LocalLift AI.",
};

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 30 30" fill="none" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill="rgba(255,255,255,0.1)" />
      <path d="M9 19 19 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M11 9h8v8"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function OnboardingPage() {
  const user = await getVerifiedUser();
  if (!user) {
    redirect("/login");
  }

  let row: BusinessRow | null = null;
  let dbFailure: "missing_table" | "permission" | "network" | null = null;

  try {
    row = await getBusinessRow();
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "";
    const msg = String((err as { message?: string })?.message ?? "").toLowerCase();
    if (code === "42P01" || msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("pgrst205")) {
      dbFailure = "missing_table";
    } else if (code === "42501" || msg.includes("permission") || msg.includes("policy")) {
      dbFailure = "permission";
    } else {
      dbFailure = "network";
    }
  }

  // Single server-side routing decision: completed profiles go to /dashboard.
  // Incomplete or absent profiles stay here. No loops: /dashboard never
  // redirects back to /onboarding, and this page only forwards when complete.
  if (!dbFailure && row?.onboarding_completed) {
    redirect("/dashboard");
  }

  const rawName = user.user_metadata?.full_name;
  const ownerName =
    typeof rawName === "string" && rawName.trim().length > 0
      ? rawName.trim()
      : "Business Owner";

  return (
    <div className="ob-page">
      <header className="ob-header">
        <div className="ob-brand">
          <BrandMark />
          <span className="ob-brand-name">LocalLift AI</span>
        </div>
        <div className="ob-header-right">
          <span className="ob-owner-chip">{ownerName}</span>
          <SignOutButton />
        </div>
      </header>

      <main className="ob-main">
        {dbFailure ? (
          <div className="ob-setup-panel">
            <h1 className="ob-heading" tabIndex={-1}>
              {dbFailure === "missing_table"
                ? "Setup required"
                : dbFailure === "permission"
                  ? "Access problem"
                  : "Connection problem"}
            </h1>
            <p className="ob-subtext">
              {dbFailure === "missing_table"
                ? "Your business profile can't load because the businesses table isn't in the database yet. Run the Supabase migration (supabase/migrations/20250601000000_create_businesses.sql) in the SQL Editor, then reload this page."
                : dbFailure === "permission"
                  ? "The database refused to read your business profile due to permissions. Check that the owner-only RLS policies and grants from the migration were applied, then reload."
                  : "We couldn't reach the database. Check your connection and reload the page."}
            </p>
            <p className="ob-hint">
              Your account is signed in and verified — nothing was lost.
            </p>
          </div>
        ) : (
          <OnboardingWizard initialRow={row} ownerName={ownerName} editMode={false} />
        )}
      </main>
    </div>
  );
}
