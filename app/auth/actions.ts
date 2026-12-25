"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTrustedOrigin } from "@/lib/supabase/redirects";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  needsEmailConfirmation?: boolean;
  email?: string;
  message?: string;
}

async function resolveOriginFromHeaders(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return getTrustedOrigin();
  }
  const hdrs = await headers();
  const originHeader = hdrs.get("origin");
  if (originHeader) {
    return getTrustedOrigin(originHeader);
  }
  const host = hdrs.get("host");
  if (host && (host.startsWith("localhost:") || host.startsWith("127.0.0.1:"))) {
    return `http://${host}`;
  }
  return getTrustedOrigin();
}

function mapSupabaseAuthError(
  error: { message?: string; status?: number; code?: string },
  context: "login" | "signup" | "resend" | "recovery" | "update_password"
): string {
  const msg = (error.message ?? "").toLowerCase();

  if (error.status === 429 || msg.includes("rate limit") || msg.includes("too many")) {
    return "Too many attempts right now. Please wait a minute and try again.";
  }

  if (msg.includes("fetch failed") || msg.includes("network")) {
    return "Unable to reach the authentication service. Check your connection and try again.";
  }

  if (context === "login") {
    if (msg.includes("email not confirmed")) {
      return "Please confirm your email address using the link we sent to your inbox before logging in.";
    }
    return "Invalid email or password. Please check your details and try again.";
  }

  if (context === "signup") {
    if (msg.includes("password")) {
      return "Please choose a stronger password (at least 8 characters).";
    }
    return "We couldn't create your account right now. Please try again.";
  }

  if (context === "recovery") {
    return "Unable to send a reset link right now. Please try again shortly.";
  }

  if (context === "update_password") {
    if (msg.includes("same password") || msg.includes("different")) {
      return "Your new password must be different from your current password.";
    }
    return "Your reset session may have expired. Request a new password reset link and try again.";
  }

  return "Something went wrong. Please try again in a moment.";
}

export async function loginAction(input: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const fieldErrors: Record<string, string> = {};

  if (!email || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = "Enter a valid email address.";
  }
  if (!password) {
    fieldErrors.password = "Enter your password.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "login"),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the authentication service. Please try again.",
    };
  }
}

export async function signupAction(input: {
  ownerName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<AuthActionResult> {
  const ownerName = input.ownerName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const confirmPassword = input.confirmPassword;
  const fieldErrors: Record<string, string> = {};

  if (!ownerName || ownerName.length < 2) {
    fieldErrors.ownerName = "Enter your full name (at least 2 characters).";
  } else if (ownerName.length > 80) {
    fieldErrors.ownerName = "Name must be 80 characters or fewer.";
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = "Enter a valid email address.";
  }

  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const origin = await resolveOriginFromHeaders();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
        data: {
          full_name: ownerName,
        },
      },
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "signup"),
      };
    }

    // Never show logged-in success if no verified session was returned.
    // Also avoids account enumeration when an email already exists.
    if (!data.session) {
      return {
        ok: true,
        needsEmailConfirmation: true,
        email,
      };
    }

    return { ok: true, needsEmailConfirmation: false };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the authentication service. Please try again.",
    };
  }
}

export async function resendConfirmationAction(
  rawEmail: string
): Promise<AuthActionResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  try {
    const supabase = await createClient();
    const origin = await resolveOriginFromHeaders();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
      },
    });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "resend"),
      };
    }

    return {
      ok: true,
      message: "If an unconfirmed account exists for that email, a fresh link is on its way.",
    };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the authentication service. Please try again.",
    };
  }
}

export async function forgotPasswordAction(
  rawEmail: string
): Promise<AuthActionResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return {
      ok: false,
      fieldErrors: { email: "Enter a valid email address." },
    };
  }

  try {
    const supabase = await createClient();
    const origin = await resolveOriginFromHeaders();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });

    if (error) {
      // Rate limits should be surfaced clearly; other responses stay non-enumerating.
      if (error.status === 429) {
        return {
          ok: false,
          error: mapSupabaseAuthError(error, "recovery"),
        };
      }
    }

    return {
      ok: true,
      email,
      message:
        "If an account exists for that email, we've sent a link to reset your password.",
    };
  } catch {
    return {
      ok: false,
      error: "Unable to reach the authentication service. Please try again.",
    };
  }
}

export async function updatePasswordAction(input: {
  password: string;
  confirmPassword: string;
}): Promise<AuthActionResult> {
  const password = input.password;
  const confirmPassword = input.confirmPassword;
  const fieldErrors: Record<string, string> = {};

  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        ok: false,
        error: "Your password reset link is invalid or has expired. Request a new link.",
      };
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      return {
        ok: false,
        error: mapSupabaseAuthError(error, "update_password"),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Unable to update your password right now. Please try again.",
    };
  }
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    // Do not claim the user is signed out when Supabase sign-out failed.
    // Send them back with a flag so the UI can inform and offer a retry.
    redirect("/login?signout=failed");
  }

  redirect("/login");
}
