import { createClient } from "@/lib/supabase/server";
import type { BusinessPatch, BusinessRow } from "@/lib/business/profile";

/**
 * Database access for the business profile. Owner IDs are always derived
 * from the verified Supabase session — never from form input.
 *
 * Revision rules:
 * - revision 0 means "no row yet" → insert a new draft at revision 1.
 * - Updates must match the exact existing revision; any mismatch returns
 *   a conflict, never a false success.
 * - Completed profiles can only be edited atomically: the update carries
 *   the completion flag in the same guarded write, so a completed profile
 *   is never partially overwritten.
 */

export async function getVerifiedUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function getBusinessRow(): Promise<BusinessRow | null> {
  const userId = await getVerifiedUserId();
  if (!userId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", userId)
    .maybeSingle();

  if (error) throw error;
  return (data as BusinessRow) ?? null;
}

export interface SaveOutcome {
  ok: boolean;
  row?: BusinessRow;
  conflict?: boolean;
  error?: string;
}

/**
 * Save a partial draft.
 * - expectedRevision 0 → insert a new draft at revision 1 (only if none exists).
 * - expectedRevision N → update the row whose revision is exactly N.
 * - Missed update or duplicate insert → conflict, never a false success.
 * - Partial patches never erase fields outside the current step.
 */
export async function saveBusinessPartial(
  patch: BusinessPatch,
  expectedRevision: number
): Promise<SaveOutcome> {
  const userId = await getVerifiedUserId();
  if (!userId) return { ok: false, error: "Please sign in again to continue." };

  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
    return { ok: false, conflict: true, error: "Invalid revision. Reload the page." };
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  // ---- Insert path: revision 0 means the owner has no row yet. ----
  if (expectedRevision === 0) {
    const { data: inserted, error: insertError } = await supabase
      .from("businesses")
      .insert({ owner_id: userId, ...patch, revision: 1, updated_at: now })
      .select()
      .maybeSingle();

    if (insertError) {
      const code = (insertError as { code?: string }).code;
      if (code === "23505") {
        // Unique(owner_id) hit: a row already exists (double click or
        // concurrent tab). Report a conflict with the current row.
        const current = await getBusinessRow();
        return {
          ok: false,
          conflict: true,
          row: current ?? undefined,
          error:
            "This profile already exists and was updated elsewhere. Reload the page to get the latest version.",
        };
      }
      throw insertError;
    }

    if (!inserted) {
      return { ok: false, conflict: true, error: "Insert did not return a row." };
    }
    return { ok: true, row: inserted as BusinessRow };
  }

  // ---- Update path: exact revision match required. ----
  const nextRevision = expectedRevision + 1;
  const { data: updated, error: updateError } = await supabase
    .from("businesses")
    .update({ ...patch, revision: nextRevision, updated_at: now })
    .eq("owner_id", userId)
    .eq("revision", expectedRevision)
    .select()
    .maybeSingle();

  if (updateError) throw updateError;

  if (updated) return { ok: true, row: updated as BusinessRow };

  // No row matched the exact revision: stale tab, completed-elsewhere,
  // or the row was deleted externally. Re-read and report a conflict.
  const current = await getBusinessRow();
  return {
    ok: false,
    conflict: true,
    row: current ?? undefined,
    error:
      "This profile was updated in another tab or window. Reload the page to get the latest version before continuing.",
  };
}

/**
 * Atomically mark onboarding complete. The completion flag is written in
 * the same revision-guarded update as the last step's data, so a completed
 * profile can never be left partially overwritten, and the previous
 * completed profile survives until this single save succeeds.
 */
export async function completeBusiness(
  finalPatch: BusinessPatch,
  expectedRevision: number
): Promise<SaveOutcome> {
  return saveBusinessPartial(
    { ...finalPatch, onboarding_completed: true, completed_step: 3 },
    expectedRevision
  );
}
