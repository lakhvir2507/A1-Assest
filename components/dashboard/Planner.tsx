"use client";
import {aiFetch,inDemo} from "@/lib/demo/client";
import {sampleClient} from "@/lib/demo/client";

import {usePage} from "./Desk"
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Research from "./Research";

export type Draft = {
  language?: import("@/lib/copyLanguages").CopyLanguage;
  product: string;
  channel: string;
  date: string;
  headline: string;
  caption: string;
  cta: string;
  audience: string;
};

type Idea = Draft & { reason: string };

type Campaign = {
  id: string;
  draft: Draft;
  status: string;
  source: "cloud" | "local";
};

const STATUSES = ["Draft", "Planned", "Active", "Completed"] as const;
const LS_KEY = (owner: string) => "ll-campaigns-" + owner;

export default function Planner({
  owner,
  draft,
  onLoad,
  onNew,
}: {
  owner: string;
  draft: Draft;
  onLoad: (d: Draft) => void;
  onNew: () => void;
}) {
  const view=usePage()
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [usingLocal, setUsingLocal] = useState(false);

  const loadLocal = useCallback((): Campaign[] => {
    try {
      const raw = (owner==="demo"?sessionStorage:localStorage).getItem(LS_KEY(owner));
      const arr = raw ? (JSON.parse(raw) as Campaign[]) : [];
      return Array.isArray(arr) ? arr.filter((c) => c && c.id && c.draft) : [];
    } catch {
      return [];
    }
  }, [owner]);

  const persistLocal = useCallback((list: Campaign[]) => {
    try {
      (owner==="demo"?sessionStorage:localStorage).setItem(LS_KEY(owner), JSON.stringify(list));
    } catch {
      /* storage full or unavailable — in-memory list still works this session */
    }
  }, [owner]);

  const refresh = useCallback(async () => {
    try {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const { data, error } = await supabase
        .from("campaigns")
        .select("id,draft,status")
        .eq("owner_id", owner)
        .order("created_at", { ascending: false });
      if (error && (error.code === "PGRST205" || error.code === "42P01")) {
        setUsingLocal(true);
        setCampaigns(loadLocal());
        return;
      }
      if (error) {
        setNote("Couldn't load your campaign library.");
        return;
      }
      setUsingLocal(false);
      setCampaigns(
        (data ?? []).map((r) => ({
          id: r.id,
          draft: r.draft as Draft,
          status: r.status ?? "Draft",
          source: "cloud" as const,
        }))
      );
    } catch {
      setUsingLocal(true);
      setCampaigns(loadLocal());
    }
  }, [owner, loadLocal]);

  useEffect(() => {
    if (view === "library" || view === "create") void refresh();
  }, [refresh,view]);

  async function planWeek() {
    if (busy) return;
    setBusy(true);
    setNote("Planning — this sends your menu and marketing profile to the configured AI providers…");
    try {
      const res = await aiFetch("/api/menu-plan", { method: "POST" });
      if (res.status === 429) { setNote("Too many planning requests — try again in a minute."); return; }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setNote(data.error ?? "Planning is unavailable right now.");
        return;
      }
      const data = (await res.json()) as { ideas?: unknown };
      if (!Array.isArray(data.ideas) || data.ideas.length === 0) {
        setNote("No usable ideas came back — try again.");
        return;
      }
      const parsed: Idea[] = [];
      for (const item of data.ideas as Record<string, unknown>[]) {
        const s = (v: unknown) => (typeof v === "string" ? v : "");
        const d: Idea = {
          product: s(item.product), channel: s(item.channel), date: s(item.date),
          headline: s(item.headline), caption: s(item.caption), cta: s(item.cta),
          audience: s(item.audience), reason: s(item.reason),
        };
        if (d.headline && d.caption) parsed.push(d);
      }
      setIdeas(parsed);
      setNote(parsed.length ? parsed.length + " idea(s) ready. Load one or save all." : "No usable ideas — try again.");
    } catch {
      setNote("Planning request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCampaign(input: Draft, status: string): Promise<boolean> {
    // A new campaign must never inherit sales, redemptions or tracking IDs.
    const { product, channel, date, headline, caption, cta, audience } = input;
    const d = { product, channel, date, headline, caption, cta, audience, ...(input.language ? {language:input.language} : {}) };
    try {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const { data, error } = await supabase
        .from("campaigns")
        .insert({ owner_id: owner, draft: d, status })
        .select("id")
        .maybeSingle();
      if (error && (error.code === "PGRST205" || error.code === "42P01")) {
        const list = loadLocal();
        list.unshift({ id: crypto.randomUUID(), draft: d, status, source: "local" });
        persistLocal(list);
        setUsingLocal(true);
        setCampaigns(list);
        return true;
      }
      if (error || !data) { setNote("Couldn't save the campaign."); return false; }
      await refresh();
      return true;
    } catch {
      const list = loadLocal();
      list.unshift({ id: crypto.randomUUID(), draft: d, status, source: "local" });
      persistLocal(list);
      setUsingLocal(true);
      setCampaigns(list);
      return true;
    }
  }

  async function updateStatus(c: Campaign, status: string) {
    if (c.source === "cloud") {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const { error } = await supabase.from("campaigns").update({ status }).eq("id", c.id).eq("owner_id", owner).eq("status",c.status).select("id").single();
      if (error) { setNote("Status not confirmed. Reloading your campaigns…"); await refresh(); return; }
    } else {
      const list = loadLocal().map((x) => (x.id === c.id ? { ...x, status } : x));
      persistLocal(list);
      setCampaigns(list);
    }
    setCampaigns((prev) => prev.map((x) => (x.id === c.id ? { ...x, status } : x)));
  }

  async function duplicate(c: Campaign) {
    await saveCampaign({ ...c.draft }, "Draft");
  }

  async function remove(c: Campaign) {
    if (!window.confirm("Delete this campaign? This can't be undone.")) return;
    if (c.source === "cloud") {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const { error } = await supabase.from("campaigns").delete().eq("id", c.id).eq("owner_id", owner).select("id").single();
      if (error) { setNote("Couldn't delete the campaign."); return; }
    } else {
      const list = loadLocal().filter((x) => x.id !== c.id);
      persistLocal(list);
    }
    setCampaigns((prev) => prev.filter((x) => x.id !== c.id));
  }

  async function saveAllIdeas() {
    if (busy || ideas.length === 0) return;
    setBusy(true);
    let ok = 0;
    for (const idea of ideas) {
      const { product, channel, date, headline, caption, cta, audience } = idea;
      if (await saveCampaign({ product, channel, date, headline, caption, cta, audience }, "Planned")) ok += 1;
    }
    setBusy(false);
    setNote(ok + " of " + ideas.length + " ideas saved to your library.");
  }

  // Trend research: keep the draft's date, channel, and audience; take the
  // trended product, headline, caption, and CTA into the editor.
  function useTrendIdea(idea: { product: string; headline: string; caption: string; cta: string }) {
    onLoad({
      ...draft,
      product: idea.product,
      headline: idea.headline,
      caption: idea.caption,
      cta: idea.cta,
    });
  }

  return (
    <div className="pl-root">
      <style>{`
        .pl-root{margin-bottom:16px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:rgba(255,255,255,.025);padding:14px 16px;display:grid;gap:12px;min-width:0}
        .pl-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
        .pl-title{margin:0;font-size:14px;font-weight:680;color:#eef1f4;flex:1;min-width:0}
        .pl-btn{border-radius:999px;padding:7px 15px;font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d6dbe0}
        .pl-btn-primary{background:#98f5cd;color:#07130d;border-color:transparent}
        .pl-btn:disabled{opacity:.5;cursor:not-allowed}
        .pl-note{margin:0;font-size:11.5px;color:#8f98a2;min-height:14px;overflow-wrap:anywhere}
        .pl-ideas{display:grid;gap:10px}
        .pl-idea{padding:12px 14px;border-radius:10px;background:rgba(152,245,205,.05);border:1px solid rgba(152,245,205,.18);display:grid;gap:6px}
        .pl-idea-meta{font-size:11.5px;color:#bdf5da;font-weight:600}
        .pl-idea-h{font-size:14px;font-weight:680;color:#eef1f4;overflow-wrap:anywhere}
        .pl-idea-c{font-size:12.5px;color:#a7afb9;overflow-wrap:anywhere}
        .pl-idea-r{font-size:11.5px;color:#8f98a2;overflow-wrap:anywhere}
        .pl-idea-actions{display:flex;gap:8px;flex-wrap:wrap}
        .pl-lib{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 12px}
        .pl-lib summary{cursor:pointer;font-size:13px;font-weight:680;color:#eef1f4}
        .pl-item{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.05)}
        .pl-item:last-child{border-bottom:0}
        .pl-item-name{flex:1;min-width:140px;font-size:13px;color:#d6dbe0;overflow-wrap:anywhere}
        .pl-item-date{font-size:11.5px;color:#7f8892;font-variant-numeric:tabular-nums}
        .pl-select{font:inherit;font-size:11.5px;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.05);color:#d6dbe0;border:1px solid rgba(255,255,255,.1);color-scheme:dark}
        .pl-local{font-size:11px;color:#f4c98f}
        @media(max-width:600px){.pl-head{flex-direction:column;align-items:stretch}}
        @media(prefers-reduced-motion:reduce){.pl-root *{transition:none!important}}
      `}</style>

      {view==="create"&&<div className="draftTools">
        <button type="button" className="pl-btn pl-btn-primary" disabled={busy||!draft.headline.trim()} onClick={async()=>{
          setBusy(true)
          try{if(await saveCampaign(draft,"Draft"))setNote("New campaign saved. Open Saved campaigns to find it.")}
          finally{setBusy(false)}
        }}>{busy?"Working…":"Save current"}</button>
        <a href="#library">Saved campaigns →</a>
      </div>}
      <div className="pl-head">

        <button type="button" className="pl-btn pl-btn-primary" onClick={planWeek} disabled={busy}
          title="Sends your menu items and marketing profile to the configured AI providers to draft campaign ideas">
          {busy ? "Planning…" : "Plan my week"}
        </button>
        <button type="button" className="pl-btn" onClick={onNew} disabled={busy}>New draft</button>
      </div>
      <p className="pl-note" aria-live="polite">{note ?? ""}</p>

      {ideas.length > 0 && (
        <div className="pl-ideas">
          {ideas.map((idea, i) => (
            <div className="pl-idea" key={i}>
              <span className="pl-idea-meta">{idea.product || "Menu item"} · {idea.channel} · {idea.date}</span>
              <span className="pl-idea-h">{idea.headline}</span>
              <span className="pl-idea-c">{idea.caption}</span>
              {idea.reason && <span className="pl-idea-r">Why: {idea.reason}</span>}
              <div className="pl-idea-actions">
                <button type="button" className="pl-btn" onClick={() => onLoad(idea)}>Use idea</button>
              </div>
            </div>
          ))}
          <div className="pl-idea-actions">
            <button type="button" className="pl-btn pl-btn-primary" onClick={saveAllIdeas} disabled={busy}>
              Save all ideas
            </button>
          </div>
        </div>
      )}

      <Research onUse={useTrendIdea} />

      <details className="pl-lib" key={view} open={view==="library"}>
        <summary>Campaign library ({campaigns.length}){usingLocal ? " — browser storage" : owner==="demo"?" — This tab":" — Cloud"}</summary>
        {usingLocal && (
          <p className="pl-local">
            Cloud table isn&apos;t set up yet, so campaigns are saved in this browser only. Run the
            campaigns migration to sync across devices.
          </p>
        )}
        {campaigns.length === 0 ? (
          <p className="pl-note">No campaigns yet. Choose Create campaign to get started.</p>
        ) : (
          campaigns.map((c) => (
            <div className="pl-item" key={c.id}>
              <span className="pl-item-name">{c.draft.headline || c.draft.product || "Untitled"}</span>
              <span className="pl-item-date">{c.draft.date}</span>
              <select
                className="pl-select"
                value={c.status}
                aria-label="Campaign status (planning only — nothing publishes automatically)"
                onChange={(e) => void updateStatus(c, e.target.value)}
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" className="pl-btn" onClick={() => onLoad(c.draft)}>Open</button>
              <button type="button" className="pl-btn" onClick={() => void duplicate(c)} disabled={busy}>Duplicate</button>
              <button type="button" className="pl-btn" onClick={() => void remove(c)} disabled={busy}>Delete</button>
            </div>
          ))
        )}
      </details>
    </div>
  );
}
