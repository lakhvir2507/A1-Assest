"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  resendConfirmationAction,
  signupAction,
} from "@/app/auth/actions";

const NETWORK_ERROR =
  "Unable to connect. Please check your internet connection and try again.";

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="btn-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export default function SignupForm() {
  const router = useRouter();
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Email confirmation state
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = ownerName.trim();
    const trimmedEmail = email.trim();
    const nextErrors: Record<string, string> = {};

    if (!trimmedName || trimmedName.length < 2) {
      nextErrors.ownerName = "Enter your full name (at least 2 characters).";
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password || password.length < 8) {
      nextErrors.password = "Use at least 8 characters.";
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const result = await signupAction({
        ownerName: trimmedName,
        email: trimmedEmail,
        password,
        confirmPassword,
      });

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? "We couldn't create your account right now. Please try again.");
        setPassword("");
        setConfirmPassword("");
        return;
      }

      if (result.needsEmailConfirmation) {
        setPendingEmail(result.email ?? trimmedEmail);
        setPassword("");
        setConfirmPassword("");
        setResendCooldown(45);
        return;
      }

      router.push("/onboarding");
      router.refresh();
    } catch {
      setFormError(NETWORK_ERROR);
      setPassword("");
      setConfirmPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!pendingEmail || resending || resendCooldown > 0) return;

    setResending(true);
    setResendError(null);
    setResendStatus(null);

    try {
      const result = await resendConfirmationAction(pendingEmail);

      if (!result.ok) {
        setResendError(result.error ?? "Unable to resend the confirmation email. Please try again.");
        return;
      }

      setResendStatus(result.message ?? "Confirmation email resent.");
      setResendCooldown(60);
    } catch {
      setResendError(NETWORK_ERROR);
    } finally {
      setResending(false);
    }
  }

  if (pendingEmail) {
    return (
      <div className="auth-panel-in">
        <h1 className="auth-heading">Check your inbox</h1>
        <p className="auth-subtext">
          We sent a confirmation link to{" "}
          <strong className="auth-email-strong">{pendingEmail}</strong>. Open the
          link in your email to verify your address and finish setting up your
          account.
        </p>

        {resendStatus && (
          <div className="auth-alert auth-alert-info" role="status">
            {resendStatus}
          </div>
        )}
        {resendError && (
          <div className="auth-alert auth-alert-error" role="alert">
            {resendError}
          </div>
        )}

        <div className="auth-inbox-actions">
          <button
            type="button"
            className="btn btn-outline auth-submit"
            onClick={handleResend}
            disabled={resending || resendCooldown > 0}
          >
            {resending
              ? "Sending…"
              : resendCooldown > 0
                ? `Resend link in ${resendCooldown}s`
                : "Resend confirmation email"}
          </button>

          <button
            type="button"
            className="auth-text-action"
            onClick={() => {
              setPendingEmail(null);
              setResendStatus(null);
              setResendError(null);
            }}
          >
            Use a different email address
          </button>
        </div>

        <p className="auth-footer-switch">
          Already confirmed?{" "}
          <Link href="/login" className="auth-mint-link">
            Log in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="auth-panel-in">
      <h1 className="auth-heading">Create your account</h1>
      <p className="auth-subtext">
        Start turning quiet days into steady local footfall.
      </p>

      {formError && (
        <div className="auth-alert auth-alert-error" role="alert">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="auth-form">
        <div className="auth-field">
          <label htmlFor="signup-name" className="auth-label">
            Owner name
          </label>
          <input
            id="signup-name"
            name="ownerName"
            type="text"
            autoComplete="name"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.ownerName)}
            aria-describedby={fieldErrors.ownerName ? "signup-name-err" : undefined}
            className="auth-input"
            placeholder="Your full name"
          />
          {fieldErrors.ownerName && (
            <p id="signup-name-err" className="auth-field-error">
              {fieldErrors.ownerName}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label htmlFor="signup-email" className="auth-label">
            Email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "signup-email-err" : undefined}
            className="auth-input"
            placeholder="owner@yourshop.com"
          />
          {fieldErrors.email && (
            <p id="signup-email-err" className="auth-field-error">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label htmlFor="signup-password" className="auth-label">
            Password
          </label>
          <div className="auth-input-wrap">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby="signup-password-hint signup-password-err"
              className="auth-input auth-input-with-toggle"
              placeholder="Create a password"
            />
            <button
              type="button"
              className="auth-pw-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          <p id="signup-password-hint" className="auth-hint">
            At least 8 characters. Mix letters and numbers for stronger security.
          </p>
          {fieldErrors.password && (
            <p id="signup-password-err" className="auth-field-error">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label htmlFor="signup-confirm" className="auth-label">
            Confirm password
          </label>
          <div className="auth-input-wrap">
            <input
              id="signup-confirm"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? "signup-confirm-err" : undefined
              }
              className="auth-input auth-input-with-toggle"
              placeholder="Re-enter your password"
            />
            <button
              type="button"
              className="auth-pw-toggle"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={
                showConfirm ? "Hide confirm password" : "Show confirm password"
              }
              aria-pressed={showConfirm}
            >
              <EyeIcon open={showConfirm} />
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p id="signup-confirm-err" className="auth-field-error">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn btn-solid auth-submit"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <span className="auth-spinner" aria-hidden="true" />
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowIcon />
            </>
          )}
        </button>
      </form>

      <p className="auth-footer-switch">
        Already have an account?{" "}
        <Link href="/login" className="auth-mint-link">
          Log in
        </Link>
      </p>
    </div>
  );
}
