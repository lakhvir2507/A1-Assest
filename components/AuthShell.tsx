import Link from "next/link";
import Scene from "@/components/Scene";

interface AuthShellProps {
  children: React.ReactNode;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 30 30" fill="none" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill="rgba(255,255,255,0.1)" />
      <path d="M9 19 19 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M11 9h8v8"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="auth-page">
      {/* Compact mobile brand header */}
      <header className="auth-mobile-header">
        <Link href="/" className="auth-brand-link" aria-label="LocalLift AI home">
          <BrandMark />
          <span className="brand-name">LocalLift AI</span>
        </Link>
        <Link href="/" className="auth-home-link">
          Back to home
        </Link>
      </header>

      {/* Left visual panel (54% on desktop, optional cropped footer on mobile) */}
      <aside className="auth-visual" aria-label="LocalLift AI neighborhood illustration">
        <div className="auth-visual-scene">
          <Scene />
        </div>
        <div className="auth-visual-feather" aria-hidden="true" />

        <div className="auth-visual-top">
          <Link href="/" className="auth-brand-link" aria-label="LocalLift AI home">
            <BrandMark />
            <span className="brand-name">LocalLift AI</span>
          </Link>
          <p className="auth-visual-tagline">
            Bring more people through your door.
          </p>
        </div>
      </aside>

      {/* Right form panel (46% on desktop, primary first on mobile) */}
      <main className="auth-main">
        <div className="auth-form-card">{children}</div>
      </main>
    </div>
  );
}
