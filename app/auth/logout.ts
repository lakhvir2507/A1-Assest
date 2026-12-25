"use server";

import { createClient } from "@/lib/supabase/server";
import type { AuthActionResult } from "@/app/auth/actions";

/**
 * Sign out without redirects. The shared <SignOutButton> client control
 * navigates to /login only on success; on a returned Supabase error or a
 * thrown/rejected action the user stays on the current page, sees a visible
 * error and can retry. app/auth/actions.ts is intentionally untouched.
 */
export async function signOutAction(): Promise<AuthActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return { ok: false, error: "Couldn't sign out. Please try again." };
    }

    return { ok: true };
  } catch {
    // Thrown transport/cookie failures must not be reported as success.
    return { ok: false, error: "Couldn't sign out. Please try again." };
  }
}
