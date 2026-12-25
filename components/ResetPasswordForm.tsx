"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { updatePasswordAction } from "@/app/auth/actions";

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

export default function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const nextErrors: Record<string, string> = {};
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
      const result = await updatePasswordAction({ password, confirmPassword });

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? "Unable to update your password. Please try again.");
        setPassword("");
        setConfirmPassword("");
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

  return (
    <div className="auth-panel-in">
      <h1 className="auth-heading">Choose a new password</h1>
      <p className="auth-subtext">
        Set a new password for your LocalLift AI account.
      </p>

      {formError && (
        <div className="auth-alert auth-alert-error" role="alert">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="auth-form">
        <div className="auth-field">
          <label htmlFor="reset-password" className="auth-label">
            New password
          </label>
          <div className="auth-input-wrap">
            <input
              id="reset-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby="reset-password-hint reset-password-err"
              className="auth-input auth-input-with-toggle"
              placeholder="Create a new password"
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
          <p id="reset-password-hint" className="auth-hint">
            At least 8 characters.
          </p>
          {fieldErrors.password && (
            <p id="reset-password-err" className="auth-field-error">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label htmlFor="reset-confirm" className="auth-label">
            Confirm new password
          </label>
          <div className="auth-input-wrap">
            <input
              id="reset-confirm"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? "reset-confirm-err" : undefined
              }
              className="auth-input auth-input-with-toggle"
              placeholder="Re-enter your new password"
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
            <p id="reset-confirm-err" className="auth-field-error">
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
              Updating password…
            </>
          ) : (
            <>
              Update password
              <ArrowIcon />
            </>
          )}
        </button>
      </form>

      <p className="auth-footer-switch">
        Need a fresh link?{" "}
        <Link href="/forgot-password" className="auth-mint-link">
          Request another reset email
        </Link>
      </p>
    </div>
  );
}
