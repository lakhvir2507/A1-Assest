import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getSafeRedirectPath,
  getTrustedOrigin,
  parseValidEmailOtpType,
} from "@/lib/supabase/redirects";

/**
 * Handles email confirmation and password recovery OTP links
 * sent by Supabase Auth (?token_hash=...&type=...).
 * Keeps recovery (/reset-password) separate from signup confirmation (/onboarding).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = parseValidEmailOtpType(searchParams.get("type"));
  const origin = getTrustedOrigin(request.url);

  const defaultNext = type === "recovery" ? "/reset-password" : "/onboarding";
  const nextPath = getSafeRedirectPath(searchParams.get("next"), defaultNext);

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    if (!error) {
      const target = type === "recovery" ? "/reset-password" : nextPath;
      return NextResponse.redirect(`${origin}${target}`);
    }
  }

  const errorDest =
    type === "recovery"
      ? "/forgot-password?error=link_expired"
      : "/login?error=link_expired";

  return NextResponse.redirect(`${origin}${errorDest}`);
}
