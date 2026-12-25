import { type EmailOtpType } from "@supabase/supabase-js";

const ALLOWED_REDIRECT_PATHS = new Set<string>([
  "/",
  "/onboarding",
  "/reset-password",
  "/login",
  "/signup",
]);

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "recovery",
  "email",
  "magiclink",
  "invite",
  "email_change",
]);

/**
 * Validates that a local redirect destination is on the explicit allowlist.
 * Rejects protocol-relative URLs, external URLs, and arbitrary paths.
 */
export function getSafeRedirectPath(
  nextParam: string | null | undefined,
  fallback: string = "/onboarding"
): string {
  if (!nextParam || typeof nextParam !== "string") {
    return fallback;
  }

  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://local.invalid");
    if (parsed.origin !== "http://local.invalid") {
      return fallback;
    }
    if (ALLOWED_REDIRECT_PATHS.has(parsed.pathname)) {
      return parsed.pathname;
    }
  } catch {
    return fallback;
  }

  return fallback;
}

/**
 * Validates an EmailOtpType query parameter against the Supabase allowlist.
 */
export function parseValidEmailOtpType(
  typeParam: string | null | undefined
): EmailOtpType | null {
  if (!typeParam) return null;
  const candidate = typeParam.trim() as EmailOtpType;
  return VALID_EMAIL_OTP_TYPES.has(candidate) ? candidate : null;
}

/**
 * Returns a trusted application origin without trusting arbitrary
 * X-Forwarded-Host headers. Uses NEXT_PUBLIC_SITE_URL when configured,
 * otherwise falls back to the request URL's own origin.
 */
export function getTrustedOrigin(requestUrl?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to request origin if NEXT_PUBLIC_SITE_URL is malformed.
    }
  }

  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to localhost default.
    }
  }

  return "http://localhost:3000";
}
