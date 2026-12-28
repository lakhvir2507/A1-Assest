"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOutAction } from "@/app/auth/logout";

const SIGNOUT_ERROR = "Couldn't sign out. Please try again.";

interface SignOutButtonProps {
  className?: string;
  label?: string;
}

/**
 * Shared sign-out control for every protected screen.
 * - Handles both a returned error and a thrown/rejected server action.
 * - Never navigates on failure: stays on the page, shows role=alert, retry enabled.
 * - On success navigates to /login and refreshes server state.
 */
export default function SignOutButton({
  className = "btn btn-outline",
  label = "Sign out",
}: SignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await signOutAction();
      if (!result.ok) {
        setError(result.error ?? SIGNOUT_ERROR);
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      setError(SIGNOUT_ERROR);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="signout-control">
      {error && (
        <div className="signout-alert" role="alert">
          {error}{" "}
          <button
            type="button"
            className="signout-retry"
            onClick={handleClick}
            disabled={pending}
          >
            Retry
          </button>
        </div>
      )}
      <button
        type="button"
        className={className}
        onClick={handleClick}
        disabled={pending}
        aria-busy={pending}
      >
        {className === "logout" && <LogOut size={16} aria-hidden="true" />}
        {pending ? "Signing out…" : label}
      </button>
    </div>
  );
}
