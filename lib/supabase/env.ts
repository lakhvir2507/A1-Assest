export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

export type SupabaseEnvValidationResult =
  | { ok: true; env: SupabaseEnv }
  | { ok: false; missing: string[]; invalid: string[]; message: string };

/**
 * Validates the public Supabase environment variables without ever
 * echoing or logging their values.
 */
export function validateSupabaseEnv(): SupabaseEnvValidationResult {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  const missing: string[] = [];
  const invalid: string[] = [];

  if (!url) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        invalid.push("NEXT_PUBLIC_SUPABASE_URL");
      }
    } catch {
      invalid.push("NEXT_PUBLIC_SUPABASE_URL");
    }
  }

  if (!publishableKey) {
    missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  if (missing.length > 0 || invalid.length > 0) {
    const parts: string[] = [];
    if (missing.length > 0) {
      parts.push(`Missing required environment variable(s): ${missing.join(", ")}`);
    }
    if (invalid.length > 0) {
      parts.push(
        `Invalid format for environment variable(s): ${invalid.join(", ")}`
      );
    }
    parts.push("Configure these values in .env.local (see .env.local.example).");

    return {
      ok: false,
      missing,
      invalid,
      message: parts.join(". "),
    };
  }

  return {
    ok: true,
    env: {
      url: url!,
      publishableKey: publishableKey!,
    },
  };
}

/**
 * Returns validated Supabase environment variables or throws a clear
 * configuration error that never exposes credential values.
 */
export function getSupabaseEnv(): SupabaseEnv {
  const result = validateSupabaseEnv();
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.env;
}
