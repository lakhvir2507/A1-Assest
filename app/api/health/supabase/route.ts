import { NextResponse } from "next/server";
import { validateSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Temporary development-only connection check.
 * Verifies that the configured Supabase project is reachable and its
 * Auth service responds using the configured publishable key.
 *
 * Disabled in production (returns 404). Never exposes credentials.
 */
export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const envCheck = validateSupabaseEnv();
  if (!envCheck.ok) {
    return NextResponse.json(
      {
        connected: false,
        stage: "env_validation",
        error: envCheck.message,
        missing: envCheck.missing,
        invalid: envCheck.invalid,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { url, publishableKey } = envCheck.env;

  try {
    // 1. Verify the Supabase Auth service endpoint is reachable and accepts the key.
    const healthUrl = new URL("/auth/v1/health", url);
    const healthResponse = await fetch(healthUrl, {
      method: "GET",
      headers: {
        apikey: publishableKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (!healthResponse.ok) {
      const reason =
        healthResponse.status === 401 || healthResponse.status === 403
          ? "Supabase rejected the configured NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
          : `Supabase Auth health endpoint returned HTTP ${healthResponse.status}.`;

      return NextResponse.json(
        {
          connected: false,
          stage: "auth_health",
          status: healthResponse.status,
          error: reason,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    // 2. Verify the @supabase/ssr server client communicates cleanly with Auth.
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();

    // When no user is signed in, Supabase returns AuthSessionMissingError
    // with user: null — that confirms the SDK + Auth service round-trip works.
    const isExpectedNoSession =
      !error || error.name === "AuthSessionMissingError";

    if (!isExpectedNoSession) {
      return NextResponse.json(
        {
          connected: false,
          stage: "ssr_auth_check",
          error: "Supabase SSR client received an unexpected authentication error.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        connected: true,
        authService: "reachable",
        authenticated: Boolean(data.user),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        connected: false,
        stage: "network",
        error:
          "Could not reach the configured NEXT_PUBLIC_SUPABASE_URL. Verify the project URL and network connectivity.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
