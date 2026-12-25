"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { forgotPasswordAction } from "@/app/auth/actions";

const NETWORK_ERROR =
  "Unable to connect. Please check your internet connection and try again.";

interface ForgotPasswordFormProps {
  initialError?: string;
}

function ArrowIcon() {
  return (
    <svg className="btn-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export default function ForgotPasswordForm({
  initialError,
}: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFieldError("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setFieldError(null);
    setFormError(null);

    try {
      const result = await forgotPasswordAction(trimmedEmail);

      if (!result.ok) {
        setFieldError(result.fieldErrors?.email ?? null);
        setFormError(result.error ?? null);
        return;
      }

      setSentMessage(
        result.message ??
          "If an account exists for that email, we've sent a password reset link."
      );
    } catch {
      setFormError(NETWORK_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-panel-in">
      <h1 className="auth-heading">Reset your password</h1>
      <p className="auth-subtext">
        Enter the email address for your account and we&apos;ll send a link to choose
        a new password.
      </p>

      {formError && (
        <div className="auth-alert auth-alert-error" role="alert">
          {formError}
        </div>
      )}

      {sentMessage ? (
        <div className="auth-alert auth-alert-info" role="status">
          {sentMessage}
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="auth-form">
          <div className="auth-field">
            <label htmlFor="forgot-email" className="auth-label">
              Email
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? "forgot-email-err" : undefined}
              className="auth-input"
              placeholder="owner@yourshop.com"
            />
            {fieldError && (
              <p id="forgot-email-err" className="auth-field-error">
                {fieldError}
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
                Sending reset link…
              </>
            ) : (
              <>
                Send reset link
                <ArrowIcon />
              </>
            )}
          </button>
        </form>
      )}

      <p className="auth-footer-switch">
        Remembered your password?{" "}
        <Link href="/login" className="auth-mint-link">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
