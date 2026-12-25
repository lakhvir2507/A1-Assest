import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSafeRedirectPath, getTrustedOrigin } from "@/lib/supabase/redirects";

/**
 * Handles PKCE code exchange callbacks from Supabase Auth.
 * Uses a trusted origin and allowlisted local redirect paths only.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = getSafeRedirectPath(searchParams.get("next"), "/onboarding");
  const origin = getTrustedOrigin(request.url);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${nextPath}`);
    }
  }

  const errorDest =
    nextPath === "/reset-password"
      ? "/forgot-password?error=link_expired"
      : "/login?error=link_expired";

  return NextResponse.redirect(`${origin}${errorDest}`);
}
