import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";
import type { BusinessRow } from "@/lib/business/profile";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import SignOutButton from "@/components/SignOutButton";
import "@/app/onboarding/onboarding.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit business profile — LocalLift AI",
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

/**
 * Explicit edit mode for a completed profile. The existing completed record
 * stays intact until the wizard's final all-steps atomic save succeeds
 * (see completeOnboardingAction — one guarded write). Signed-out users are
 * sent to /login; an absent business goes to /onboarding; DB failures never
 * wipe progress.
 */
export default async function BusinessEditPage() {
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

  if (!dbFailure && (!row || !row.onboarding_completed)) {
    // Nothing completed to edit — route to onboarding, no loops.
    redirect("/onboarding");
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
              Connection problem
            </h1>
            <p className="ob-subtext">
              {dbFailure === "missing_table"
                ? "The businesses table isn't set up yet, so there's nothing to edit. Run the Supabase migration first."
                : dbFailure === "permission"
                  ? "The database refused to read your business profile due to permissions. Check the RLS policies and reload."
                  : "We couldn't reach the database. Your completed profile is untouched — please reload the page."}
            </p>
          </div>
        ) : (
          <OnboardingWizard
            initialRow={row}
            ownerName={ownerName}
            editMode={true}
            finishTo="/dashboard"
          />
        )}
      </main>
    </div>
  );
}
