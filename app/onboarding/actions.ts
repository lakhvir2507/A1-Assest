"use server";

import { getVerifiedUser } from "@/lib/supabase/server";
import {
  validateStep1,
  validateStep2,
  validateStep3,
  type BusinessRow,
} from "@/lib/business/profile";
import {
  getBusinessRow,
  saveBusinessPartial,
  completeBusiness,
} from "@/lib/business/service";

export interface SaveActionStepResult {
  ok: boolean;
  error?: string;
  errorKind?: "validation" | "conflict" | "missing_table" | "permission" | "network" | "auth";
  fieldErrors?: Record<string, string>;
  conflict?: boolean;
  row?: BusinessRow;
}

function classifyDbError(err: unknown): { error: string; errorKind: NonNullable<SaveActionStepResult["errorKind"]> } {
  const code = (err as { code?: string })?.code ?? "";
  const msg = String((err as { message?: string })?.message ?? "").toLowerCase();

  // Postgres: relation does not exist — migration not yet applied.
  if (code === "42P01" || msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("pgrst205")) {
    return {
      error:
        "The businesses table isn't set up yet. Ask the project owner to run the Supabase migration before saving.",
      errorKind: "missing_table",
    };
  }
  // Postgres: insufficient privilege — RLS or grants problem.
  if (code === "42501" || msg.includes("permission") || msg.includes("policy")) {
    return {
      error:
        "The database refused this save due to permissions. Check the table's RLS policies and grants.",
      errorKind: "permission",
    };
  }
  // Transport / network failures.
  if (msg.includes("fetch failed") || msg.includes("network") || msg.includes("timeout")) {
    return {
      error: "Unable to connect. Please check your internet connection and try again.",
      errorKind: "network",
    };
  }
  return {
    error: "We couldn't save your changes right now. Please try again.",
    errorKind: "network",
  };
}

export async function saveBusinessStepAction(input: {
  step: 1 | 2 | 3;
  payload: unknown;
  revision: number;
}): Promise<SaveActionStepResult> {
  const user = await getVerifiedUser();
  if (!user) {
    return { ok: false, error: "Please sign in again to continue.", errorKind: "auth" };
  }

  if (input.step !== 1 && input.step !== 2 && input.step !== 3) {
    return { ok: false, error: "Invalid step.", errorKind: "validation" };
  }

  if (!Number.isInteger(input.revision) || input.revision < 0) {
    return {
      ok: false,
      error: "This page is out of date. Reload to get the latest version.",
      errorKind: "conflict",
      conflict: true,
    };
  }

  const validator =
    input.step === 1 ? validateStep1 : input.step === 2 ? validateStep2 : validateStep3;

  const result = validator(input.payload);
  if (!result.ok || !result.patch) {
    return { ok: false, fieldErrors: result.fieldErrors ?? {}, errorKind: "validation" };
  }

  try {
    // Never partially overwrite an already-completed profile; edits must go
    // through the atomic /business/edit finish path instead.
    const existing = await getBusinessRow();
    if (existing?.onboarding_completed) {
      return {
        ok: false,
        error:
          "This profile is already complete. Use “Edit business profile” to make changes safely.",
        errorKind: "conflict",
        conflict: true,
        row: existing,
      };
    }

    const outcome = await saveBusinessPartial(
      { ...result.patch, completed_step: input.step },
      input.revision
    );

    if (!outcome.ok || outcome.conflict) {
      return {
        ok: false,
        conflict: true,
        errorKind: "conflict",
        row: outcome.row,
        error:
          outcome.error ??
          "This profile was updated in another tab or window. Reload the page to get the latest version before continuing.",
      };
    }

    return { ok: true, row: outcome.row };
  } catch (err) {
    const c = classifyDbError(err);
    return { ok: false, ...c };
  }
}

/**
 * Finish action: validates ALL THREE step payloads server-side, then makes
 * exactly ONE database write — completeBusiness with the merged patch — so
 * the previous completed profile (edit mode) survives until this single
 * guarded write succeeds. No chained partial calls.
 *
 * CONTRACT for callers:
 *   completeOnboardingAction({
 *     step1: { business_name, category, custom_category, city, neighborhood,
 *              phone, public_address, timezone },
 *     step2: { products: [{ id, name, price, cost, costKnown, featured? }],
 *              featured_product_id? },
 *     step3: { goal, audience, custom_audience, channels, language, tone,
 *              budgetKnown, budget, closed_weekdays },
 *     revision: number   // current row revision (0 if no row yet)
 *   })
 * Returns { ok, row?, error?, errorKind?, fieldErrors?, conflict? }.
 * On success row.onboarding_completed === true and revision has advanced.
 */
export async function completeOnboardingAction(input: {
  step1: unknown;
  step2: unknown;
  step3: unknown;
  revision: number;
}): Promise<SaveActionStepResult> {
  const user = await getVerifiedUser();
  if (!user) {
    return { ok: false, error: "Please sign in again to continue.", errorKind: "auth" };
  }

  if (!Number.isInteger(input.revision) || input.revision < 0) {
    return {
      ok: false,
      error: "This page is out of date. Reload to get the latest version.",
      errorKind: "conflict",
      conflict: true,
    };
  }

  const s1 = validateStep1(input.step1);
  if (!s1.ok || !s1.patch) {
    return {
      ok: false,
      fieldErrors: s1.fieldErrors ?? {},
      error: "Step 1 has problems. Fix the highlighted fields and try again.",
      errorKind: "validation",
    };
  }

  const s2 = validateStep2(input.step2);
  if (!s2.ok || !s2.patch) {
    return {
      ok: false,
      fieldErrors: s2.fieldErrors ?? {},
      error: "Step 2 has problems. Check your products and prices.",
      errorKind: "validation",
    };
  }

  const s3 = validateStep3(input.step3);
  if (!s3.ok || !s3.patch) {
    return {
      ok: false,
      fieldErrors: s3.fieldErrors ?? {},
      error: "Step 3 has problems. Check your growth preferences.",
      errorKind: "validation",
    };
  }

  try {
    // ONE atomic, revision-guarded write: merged step 1+2+3 patches plus the
    // completion flag. The prior completed profile stays intact on any failure.
    const outcome = await completeBusiness(
      { ...s1.patch, ...s2.patch, ...s3.patch },
      input.revision
    );

    if (!outcome.ok || !outcome.row) {
      return {
        ok: false,
        conflict: outcome.conflict,
        errorKind: outcome.conflict ? "conflict" : "network",
        row: outcome.row,
        error:
          outcome.error ??
          "We couldn't complete onboarding. Please try again.",
      };
    }

    return { ok: true, row: outcome.row };
  } catch (err) {
    const c = classifyDbError(err);
    return { ok: false, ...c };
  }
}

/** Absent-business probe used by protected pages. */
export async function hasBusinessAction(): Promise<boolean> {
  const user = await getVerifiedUser();
  if (!user) return false;
  try {
    const row = await getBusinessRow();
    return row !== null;
  } catch {
    // Never interpret a DB failure as "absent".
    throw new Error("db_unavailable");
  }
}
