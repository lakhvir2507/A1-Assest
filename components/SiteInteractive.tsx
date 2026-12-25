"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type DialogId =
  | "how-it-works"
  | "features"
  | "examples"
  | "faq"
  | "promo-studio"
  | "view-demo"
  | null;

const NAV_ITEMS: { label: string; dialog: DialogId }[] = [
  { label: "How it works", dialog: "how-it-works" },
  { label: "Features", dialog: "features" },
  { label: "Examples", dialog: "examples" },
  { label: "FAQ", dialog: "faq" },
];

function ArrowIcon() {
  return (
    <svg className="btn-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 30 30" fill="none">
      <rect width="30" height="30" rx="8" fill="rgba(255,255,255,0.1)" />
      <path d="M9 19 19 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11 9h8v8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

/* ---------------- Dialog body content ---------------- */

function HowItWorksBody() {
  const steps = [
    { title: "Spot a quiet day", body: "LocalLift looks at your simple sales or footfall pattern and flags the days that are consistently slower than the rest." },
    { title: "Plan a targeted offer", body: "Pick a time window and audience, like Tuesday afternoons for nearby students, and set a short, clear offer." },
    { title: "Share and measure", body: "Get a ready poster and reel plus a redemption code to share on WhatsApp or Instagram, then track how many people redeem it." },
  ];
  return (
    <div className="step-list">
      {steps.map((s, i) => (
        <div className="step" key={s.title}>
          <span className="step-num">{i + 1}</span>
          <div>
            <strong>{s.title}</strong>
            <p style={{ marginTop: 4 }}>{s.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function FeaturesBody() {
  const features = [
    "Quiet-day detection from your own sales pattern",
    "Guided offer builder with sensible defaults",
    "Auto-generated poster and short reel concepts",
    "A shareable redemption code for WhatsApp and Instagram",
    "A simple redemption counter so you can see what worked",
  ];
  return (
    <ul style={{ margin: "14px 0 0", paddingLeft: 18, color: "rgba(255,255,255,0.68)", fontSize: 14.5, lineHeight: 1.7 }}>
      {features.map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  );
}

function ExamplesBody() {
  const cards = [
    { name: "Café", desc: "Weekday afternoon slow spell, fixed with a combo offer." },
    { name: "Salon", desc: "Slow midweek mornings, filled with a first-time client discount." },
    { name: "Bakery", desc: "Monday lull, turned around with a limited-hour pastry deal." },
  ];
  return (
    <div className="example-grid">
      {cards.map((c) => (
        <div className="example-card" key={c.name}>
          <h3>{c.name}</h3>
          <p>{c.desc}</p>
        </div>
      ))}
    </div>
  );
}

function FaqBody() {
  const [open, setOpen] = useState<number | null>(0);
  const items = [
    {
      q: "Is this using real sales data right now?",
      a: "Not yet. Campaign examples use sample data while business setup and campaign tools are being built.",
    },
    {
      q: "How would I share an offer with customers?",
      a: "Right now, sharing is manual: you download the generated poster or reel and post it yourself on WhatsApp status or Instagram.",
    },
    {
      q: "How are redemptions counted?",
      a: "Each offer gets a short code, like TUE149. Customers mention or show the code, and you mark it as redeemed; the app simply totals those marks.",
    },
    {
      q: "How does account sign-up work?",
      a: "You can create an owner account with your email and password, confirm your inbox link, and sign in securely. Business profile setup will open inside your account in the next phase.",
    },
  ];
  return (
    <div>
      {items.map((it, i) => (
        <div className="accordion-item" key={it.q}>
          <button
            className="accordion-trigger"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            {it.q}
            <span style={{ transform: open === i ? "rotate(45deg)" : "none", transition: "transform 200ms" }}>+</span>
          </button>
          <div className={`accordion-panel ${open === i ? "open" : ""}`}>
            <p>{it.a}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function PromoStudioBody() {
  return (
    <div>
      <p>
        Promo Studio will turn your offer into a ready-to-post poster and a short vertical
        reel concept, using your shop&apos;s colors and a plain-language headline, so you don&apos;t
        have to design anything yourself.
      </p>
      <div className="example-grid" style={{ marginTop: 16 }}>
        <div className="example-card">
          <h3>Poster concept</h3>
          <p>Square image, big offer text, your shop name, and the redemption code.</p>
        </div>
        <div className="example-card">
          <h3>Reel concept</h3>
          <p>A 10–15 second vertical script with captions you can record on your phone.</p>
        </div>
      </div>
    </div>
  );
}

function ViewDemoBody() {
  return (
    <div>
      <span className="case-study-tag">Fictional case study</span>
      <p style={{ marginTop: 10 }}>
        <strong>The Daily Grind Café</strong> noticed Tuesdays between 3–6pm were its
        quietest window. They set up a <strong>₹149 coffee and sandwich combo</strong>,
        valid only in that window, and targeted nearby students over WhatsApp and
        Instagram with the code <strong>TUE149</strong>.
      </p>
      <p>
        Each time a student mentioned or showed the code at the counter, the café marked
        it redeemed in the app. At the end of the week, the total redemption count simply
        reflects how many of those marks were made — a plain count, not a sales
        estimate or financial claim.
      </p>
    </div>
  );
}

const DIALOG_CONTENT: Record<Exclude<DialogId, null>, { title: string; render: () => JSX.Element }> = {
  "how-it-works": { title: "How LocalLift AI works", render: HowItWorksBody },
  "features": { title: "What's planned", render: FeaturesBody },
  "examples": { title: "Example businesses", render: ExamplesBody },
  "faq": { title: "Frequently asked questions", render: FaqBody },
  "promo-studio": { title: "Promo Studio preview", render: PromoStudioBody },
  "view-demo": { title: "Demo case study", render: ViewDemoBody },
};

export default function SiteInteractive() {
  const [dialog, setDialog] = useState<DialogId>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastFocused = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const openDialog = (id: DialogId) => {
    lastFocused.current = document.activeElement as HTMLElement;
    setMenuOpen(false);
    setDialog(id);
  };

  const closeDialog = () => {
    setDialog(null);
    lastFocused.current?.focus?.();
  };

  useEffect(() => {
    if (!dialog) return;
    dialogRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDialog();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog]);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [menuOpen]);

  return (
    <>
      <header className="site-header">
        <Link href="/" className="brand" aria-label="LocalLift AI home">
          <BrandMark />
          <span className="brand-name">LocalLift AI</span>
        </Link>

        <ul className="nav-links">
          {NAV_ITEMS.map((item) => (
            <li key={item.label}>
              <button className="nav-link" onClick={() => openDialog(item.dialog)}>
                {item.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="header-actions">
          <Link href="/login" className="btn btn-outline">
            Log in
          </Link>
          <Link href="/signup" className="btn btn-solid">
            Get started
          </Link>
          <button
            className="hamburger"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </header>

      <section className="hero">
        <button className="pill" onClick={() => openDialog("promo-studio")}>
          <span className="pill-tag">New</span>
          Promo Studio
          <ArrowIcon />
        </button>

        <h1 className="headline">
          <span className="headline-line">
            <span>From slow days to</span>
          </span>
          <span className="headline-line">
            <span>sold-out days.</span>
          </span>
        </h1>

        <p className="subtext">
          Plan campaigns, create posters and reels, and track results for your local
          business.
        </p>

        <div className="hero-actions">
          <button className="btn btn-outline btn-hero" onClick={() => openDialog("view-demo")}>
            <PlayIcon />
            View demo
          </button>
          <Link href="/signup" className="btn btn-solid btn-hero">
            Get started
            <ArrowIcon />
          </Link>
        </div>
      </section>

      {menuOpen && (
        <>
          <div className="mobile-menu-overlay" onClick={() => setMenuOpen(false)} />
          <div
            className="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
          >
            <button className="mobile-menu-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
              <CloseIcon />
            </button>
            <nav>
              {NAV_ITEMS.map((item) => (
                <button key={item.label} className="nav-link" onClick={() => openDialog(item.dialog)}>
                  {item.label}
                </button>
              ))}
              <Link href="/login" className="nav-link" onClick={() => setMenuOpen(false)}>
                Log in
              </Link>
            </nav>
            <div className="mobile-menu-actions">
              <Link href="/signup" className="btn btn-solid" onClick={() => setMenuOpen(false)}>
                Get started
              </Link>
            </div>
          </div>
        </>
      )}

      {dialog && (
        <div className="dialog-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDialog(); }}>
          <div
            className="dialog dialog-wrap"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            tabIndex={-1}
            ref={dialogRef}
          >
            <button className="btn btn-outline dialog-close" aria-label="Close dialog" onClick={closeDialog} style={{ width: 36, height: 36, padding: 0 }}>
              <CloseIcon />
            </button>
            <h2 id="dialog-title">{DIALOG_CONTENT[dialog].title}</h2>
            {DIALOG_CONTENT[dialog].render()}
          </div>
        </div>
      )}
    </>
  );
}
