"use client";
import {aiFetch,inDemo} from "@/lib/demo/client";

import { useState } from "react";

type Idea = { product: string; headline: string; caption: string; cta: string };
type Result = {
  provider?: string;
  summary: string;
  sources: { title: string; url: string }[];
  suggestions: string;
  checkedAt: string;
  idea: Idea | null;
};

export default function Research({ onUse }: { onUse: (idea: Idea) => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function research() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await aiFetch("/api/trends", { method: "POST" });
      if (res.status === 429) { setError("Too many research requests — try again in a minute."); return; }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Research is unavailable right now.");
        return;
      }
      const data = (await res.json()) as Result;
      if (!data || typeof data.summary !== "string" || !Array.isArray(data.sources)) {
        setError("The research response could not be read. Try again.");
        return;
      }
      setResult(data);
    } catch {
      setError("Research request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const checked = result
    ? new Date(result.checkedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "";

  return (
    <div className="rs-root">
      <style>{`
        .rs-root{margin-bottom:16px;border:1px solid rgba(152,245,205,.18);border-radius:14px;background:linear-gradient(180deg,#14171d,#101318);padding:14px 16px;display:grid;gap:10px;min-width:0}
        .rs-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
        .rs-radar{flex:none;width:36px;height:36px;color:#98f5cd}
        .rs-title{margin:0;font-size:14px;font-weight:680;color:#eef1f4;flex:1;min-width:0}
        .rs-btn{border-radius:999px;padding:8px 16px;font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d6dbe0}
        .rs-btn-primary{background:#98f5cd;color:#07130d;border-color:transparent}
        .rs-btn:disabled{opacity:.5;cursor:not-allowed}
        .rs-note{margin:0;font-size:11.5px;color:#8f98a2;overflow-wrap:anywhere}
        .rs-warn{color:#f4c98f}
        .rs-scope{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#bdf5da;background:rgba(152,245,205,.1);border:1px solid rgba(152,245,205,.25);border-radius:999px;padding:3px 10px}
        .rs-summary{margin:0;padding:12px 14px;font-size:13px;line-height:1.55;color:#e8f5ee;background:rgba(152,245,205,.06);border:1px solid rgba(152,245,205,.2);border-radius:10px;overflow-wrap:anywhere}
        .rs-label{display:block;margin-bottom:4px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#98f5cd}
        .rs-caveat{margin:6px 0 0;font-size:11.5px;color:#a39a8c}
        .rs-src{display:grid;gap:4px}
        .rs-src a{color:#bdf5da;font-size:12.5px;overflow-wrap:anywhere}
        .rs-meta{font-size:11px;color:#7f8892}
        .rs-iframe{width:100%;border:1px solid rgba(255,255,255,.1);border-radius:10px;height:70px;background:#0d0f14}
        .rs-idea{padding:12px 14px;border-radius:10px;background:rgba(152,245,205,.07);border:1px solid rgba(152,245,205,.28);display:grid;gap:6px}
        .rs-idea-meta{font-size:11.5px;color:#bdf5da;font-weight:600}
        .rs-idea-h{font-size:14px;font-weight:680;color:#eef1f4;overflow-wrap:anywhere}
        .rs-idea-c{font-size:12.5px;color:#a7afb9;overflow-wrap:anywhere}
        .rs-idea-cta{font-size:12px;color:#98f5cd;font-weight:600}
        @media(max-width:600px){.rs-head{align-items:stretch;flex-direction:column}.rs-btn{width:100%}}
        @media(prefers-reduced-motion:reduce){.rs-root *{transition:none!important}}
      `}</style>

      <div className="rs-head">
        <svg className="rs-radar" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" opacity="0.55" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <path d="M12 12L18.5 5.5" strokeLinecap="round" />
        </svg>
        <p className="rs-title">Category trend research</p>
        <button
          type="button"
          className="rs-btn rs-btn-primary"
          onClick={research}
          disabled={busy}
          title="Sends your city, category, and product names to available search providers (Gemini, Google News, Groq or Mistral)"
        >
          {busy ? "Researching…" : "Research trends"}
        </button>
      </div>
      <p className="rs-note">
        When you click, your city, business category, and product names (no other private data) are
        sent to available search providers (Gemini, Google News, Groq or Mistral) to find verifiable recent trends.
      </p>
      {error && <p className="rs-note rs-warn" role="alert">{error}</p>}
      {result && (
        <>
          <p className="rs-meta">Checked {checked}</p>
          <span className="rs-scope">India · {result.provider || "Market research"}</span>
          <div className="rs-summary" role="status">
            <span className="rs-label">{result.provider==="Sample only"?"Practice example":"Evidence"}</span>
            {result.summary}
            <p className="rs-caveat">
              This reflects national coverage and doesn&apos;t prove demand in your city — treat it
              as background, not proof.
            </p>
          </div>
          {result.sources.length > 0 && (
            <div className="rs-src">
              <span className="rs-label">Sources</span>
              {result.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              ))}
            </div>
          )}
          {result.suggestions && (
            <iframe
              className="rs-iframe"
              title="Related Google searches"
              srcDoc={result.suggestions}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
            />
          )}
          {result.idea && (
            <div className="rs-idea">
              <span className="rs-idea-meta">Suggested campaign · {result.idea.product}</span>
              <span className="rs-idea-h">{result.idea.headline}</span>
              <span className="rs-idea-c">{result.idea.caption}</span>
              <span className="rs-idea-cta">{result.idea.cta}</span>
              <div>
                <button type="button" className="rs-btn rs-btn-primary" onClick={() => onUse(result.idea!)}>
                  Use in campaign
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
