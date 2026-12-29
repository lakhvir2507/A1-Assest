"use client";
import {sampleClient} from "@/lib/demo/client";

import {usePage} from "./Desk"
import { useCallback, useEffect, useMemo, useState } from "react";
import type {Metric} from "./Analytics";
import Comparison from "./Comparison";
import Report from "./Report";
import Offers, {type Trial} from "./Offers";
import { createClient } from "@/lib/supabase/client";

type Campaign = {
  id: string;
  draft: Record<string, unknown> & {
    trial?: Trial;
    revision?: string;
    headline?: unknown;
    date?: unknown;
    trackingCode?: unknown;
    results?: Record<string, unknown> | undefined;
    pack?: unknown;
  };
  status: string;
};

type ResultsData = {
  views: number;
  enquiries: number;
  orders: number;
  revenue: number;
  costs: number;
  spend: number;
};

const ZERO: ResultsData = { views: 0, enquiries: 0, orders: 0, revenue: 0, costs: 0, spend: 0 };

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

function isAmount(k:string){return ["revenue","costs","spend"].includes(k)}
function toInt(v: string): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : -1;
}

function nextStep(r: ResultsData): string {
  if (r.spend === 0) {
    if (r.orders > 0) return "Add your marketing spend to see your campaign ROI.";
    if (r.enquiries > 0) return "Follow up every enquiry within 24 hours to convert them into orders.";
    return "Share the campaign more widely this week and keep logging views and enquiries.";
  }
  const roi = (r.revenue - r.costs - r.spend) / r.spend;
  if (roi >= 1) return "Strong return — repeat this campaign soon and increase reach gradually.";
  if (roi >= 0) return "Break-even territory — tighten the audience or offer and test a shorter window.";
  return "Losing money on this campaign — pause spend, review what worked, and relaunch with the best-performing channel only.";
}

/** Convert any saved pack object into readable "Label: value" lines. */
function packLines(pack: Record<string, unknown>): string[] {
  const lines: string[] = [];
  for (const [k, v] of Object.entries(pack)) {
    if (typeof v === "string" && v.trim()) {
      lines.push(k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1") + ": " + v.trim());
    } else if (Array.isArray(v) && v.length > 0) {
      lines.push(k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1") + ":");
      for (const item of v) {
        if (typeof item === "string" && item.trim()) lines.push("  • " + item.trim());
      }
    }
  }
  return lines;
}

export default function Results({ owner,name,rows }: { owner: string;name:string;rows:Metric[] }) {
  const [report,showReport]=useState(false);
  const view=usePage();
  const open=view==="results"||view==="offers";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState<ResultsData>(ZERO);
  const [trackedCode, setTrackedCode] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const { data, error: err } = await supabase
        .from("campaigns")
        .select("id,draft,status")
        .eq("owner_id", owner)
        .order("created_at", { ascending: false });
      if (err) {
        setError("Couldn't load your campaigns.");
        setCampaigns([]);
        return;
      }
      const list = (data ?? []) as Campaign[];
      setCampaigns(list);
      // Preserve the current selection on refresh; otherwise pick the newest.
      setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? ""));
    } catch {
      setError("Couldn't load your campaigns.");
    } finally {
      setLoading(false);
    }
  }, [owner]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const selected = useMemo(() => campaigns.find((c) => c.id === selectedId) ?? null, [campaigns, selectedId]);

  const savedPack = useMemo(() => {
    const pack = selected?.draft.pack;
    if (pack && typeof pack === "object" && !Array.isArray(pack)) {
      return pack as Record<string, unknown>;
    }
    return null;
  }, [selected]);

  // Prefill the form from any saved results on the selected campaign.
  useEffect(() => {
    if (!selected) return;
    const saved = selected.draft.results;
    const d: Record<string, unknown> = saved && typeof saved === "object" ? saved : {};
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
    setForm({
      views: num(d.views), enquiries: num(d.enquiries), orders: num(d.orders),
      revenue: num(d.revenue), costs: num(d.costs), spend: num(d.spend),
    });
    setTrackedCode(typeof selected.draft.trackingCode === "string" ? selected.draft.trackingCode : "");
  }, [selected?.id,selected?.draft.results,selected?.draft.trackingCode]);

  const trackingCode = useMemo(() => {
    if (trackedCode.trim()) return trackedCode.trim();
    if (!selected) return "";
    return selected.id.slice(0, 8);
  }, [trackedCode, selected]);

  const derived = useMemo(() => {
    const profit = form.revenue - form.costs - form.spend;
    const roi = form.spend > 0 ? profit / form.spend : null;
    return { profit, roi };
  }, [form]);

  async function copyTracking() {
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNote("Copy failed — select the code manually.");
    }
  }

  async function writeDraft(c:Campaign, patch:Partial<Campaign["draft"]>){
    const draft={...c.draft,...patch,revision:crypto.randomUUID()};
    const query=(owner==="demo"?sampleClient():createClient()).from("campaigns").update({draft}).eq("owner_id",owner).eq("id",c.id);
    const matching=c.draft.revision?query.eq("draft->>revision",c.draft.revision):query.is("draft->>revision",null);
    const {data,error}=await matching.select("id").single();
    if(error||!data)return false;
    setCampaigns(prev=>prev.map(x=>x.id===c.id?{...x,draft}:x));
    return true;
  }
  async function saveTrial(trial:Trial){
    if(!selected||saving||loading)return false;
    setSaving(true);
    try{return await writeDraft(selected,{trial})}
    catch{return false}
    finally{setSaving(false)}
  }

  async function saveResults() {
    if (!selected || saving) return;
    // Counts are whole numbers. Currency supports paise.
    for (const [k, v] of Object.entries(form)) {
      if (!Number.isFinite(v) || v < 0 || (isAmount(k) ? Number(v.toFixed(2))!==v : !Number.isInteger(v))) {
        setNote("Use whole counts and nonnegative amounts with up to two decimals.");
        return;
      }
    }
    setSaving(true);
    setNote(null);
    try {
      if(!await writeDraft(selected,{trackingCode,results:{...form}})){
        setNote("Save failed. Refresh to check for edits on another device.");
        return;
      }
      setNote("Results saved for this campaign.");
    } catch {
      setNote("Couldn't save the results. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function downloadPackText() {
    if (!savedPack) return;
    const text = [
      "Saved campaign pack",
      typeof selected?.draft.headline === "string" ? selected.draft.headline : "",
      "",
      ...packLines(savedPack),
      "",
      "Tracking code: " + trackingCode,
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "campaign-pack.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const numField = (k: keyof ResultsData, label: string) => (
    <div className="rs2-field" key={k}>
      <label htmlFor={"rs2-" + k}>{label}</label>
      <input
        id={"rs2-" + k}
        type="number"
        min={0}
        step={isAmount(k)?0.01:1}
        value={form[k] === 0 ? "" : String(form[k])}
        placeholder="0"
        onChange={(e) => {
          const n = isAmount(k)?Number(e.target.value):toInt(e.target.value);
          setForm((f) => ({ ...f, [k]: n >= 0 ? n : 0 }));
        }}
      />
    </div>
  );

  return (
    <details id="results" className="rs2-root" open={open}>
      <style>{`
        .rs2-root{margin-bottom:20px;border:1px solid rgba(152,245,205,.2);border-radius:16px;background:linear-gradient(180deg,#12151b,#0e1015);overflow:hidden}
        .rs2-root>summary{cursor:pointer;padding:15px 18px;font-size:15px;font-weight:700;color:#eef1f4;list-style:none;display:flex;align-items:center;gap:10px}
        .rs2-root>summary::before{content:"▸";color:#98f5cd;transition:transform .15s}
        .rs2-root[open]>summary::before{transform:rotate(90deg)}
        .rs2-body{padding:0 18px 18px;display:grid;gap:12px;min-width:0}
        .rs2-select{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
        .rs2-select select{flex:1;min-width:200px;padding:8px 10px;font:inherit;font-size:13px;color:#f2f4f6;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.11);border-radius:9px;color-scheme:dark}
        .rs2-code{font-family:ui-monospace,monospace;font-size:12.5px;color:#bdf5da;background:rgba(152,245,205,.08);border:1px solid rgba(152,245,205,.22);border-radius:9px;padding:6px 12px;overflow-wrap:anywhere}
        .rs2-btn{border-radius:999px;padding:7px 14px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d6dbe0}
        .rs2-btn-primary{background:#98f5cd;color:#07130d;border-color:transparent}
        .rs2-btn:disabled{opacity:.5;cursor:not-allowed}
        .rs2-note{margin:0;font-size:11.5px;color:#8f98a2;min-height:14px;overflow-wrap:anywhere}
        .rs2-warn{color:#f4c98f}
        .rs2-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
        .rs2-field{display:grid;gap:4px;min-width:0}
        .rs2-field label{font-size:11.5px;font-weight:600;color:#a7afb9}
        .rs2-field input{width:100%;padding:8px 10px;font:inherit;font-size:13px;color:#f2f4f6;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.11);border-radius:9px;color-scheme:dark}
        .rs2-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
        .rs2-stat{padding:10px 12px;border-radius:10px;background:rgba(152,245,205,.05);border:1px solid rgba(152,245,205,.16);display:grid;gap:2px;min-width:0}
        .rs2-stat b{font-size:15px;color:#eef1f4;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
        .rs2-stat span{font-size:10.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#7f8892}
        .rs2-next{margin:0;padding:11px 13px;font-size:12.5px;line-height:1.5;color:#bdf5da;background:rgba(152,245,205,.07);border:1px solid rgba(152,245,205,.24);border-radius:10px;overflow-wrap:anywhere}
        .rs2-empty{margin:0;padding:14px;font-size:13px;color:#8f98a2;text-align:center;border:1px dashed rgba(255,255,255,.12);border-radius:10px}
        .rs2-pack{border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:10px 12px;background:rgba(255,255,255,.02)}
        .rs2-pack summary{cursor:pointer;font-size:13px;font-weight:680;color:#eef1f4}
        .rs2-pack-body{padding-top:10px;display:grid;gap:5px}
        .rs2-pack-line{margin:0;font-size:12.5px;line-height:1.5;color:#d6dbe0;white-space:pre-wrap;overflow-wrap:anywhere}
        @media(max-width:700px){.rs2-grid,.rs2-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:430px){.rs2-grid,.rs2-stats{grid-template-columns:minmax(0,1fr)}}
        @media(prefers-reduced-motion:reduce){.rs2-root *{transition:none!important}}
      `}</style>

      <summary>Campaign results</summary>
      <div className="rs2-body">
        {loading && <p className="rs2-note">Loading your campaigns…</p>}
        {error && <p className="rs2-note rs2-warn" role="alert">{error}</p>}
        {!loading && !error && campaigns.length === 0 && (
          <p className="rs2-empty">
            No saved campaigns yet. Create and save a campaign in the Growth Studio above, then log
            its results here.
          </p>
        )}

        {campaigns.length > 0 && (
          <>
            <div className="rs2-select">
              <select
                aria-label="Select a campaign"
                disabled={saving||loading}
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {campaigns.map((c) => {
                  const h = typeof c.draft.headline === "string" ? c.draft.headline : "Untitled";
                  const d = typeof c.draft.date === "string" ? " · " + c.draft.date : "";
                  return <option key={c.id} value={c.id}>{h}{d} · {c.status}</option>;
                })}
              </select>
              <button type="button" className="rs2-btn" onClick={() => void load()} disabled={loading||saving}>
                Refresh
              </button>
            </div>

            {selected && (
              <>
                {view==="results" && <Comparison date={selected.draft.date} rows={rows} />}
                <button type="button" className="rs2-btn rs2-btn-primary reportLink" disabled={saving||loading} onClick={()=>showReport(true)}>Preview PDF report</button>
                {report&&<Report name={name} headline={String(selected.draft.headline||"Campaign")} code={trackingCode} stats={form} trial={selected.draft.trial} lines={savedPack?packLines(savedPack):[selected.draft.caption,selected.draft.cta].filter((x):x is string=>typeof x==="string"&&!!x)} close={()=>showReport(false)} advice={nextStep(form)}/>}
                <div className="trialView"><Offers key={selected.id+String(loading)} id={selected.id} saved={selected.draft.trial} busy={saving||loading} save={saveTrial} apply={v=>{setForm(f=>({...f,...v}));location.hash="results"}}/></div>
                <div className="resultView"><div className="rs2-select">
                  <span className="rs2-code">Tracking code: {trackingCode}</span>
                  <button type="button" className="rs2-btn" onClick={() => void copyTracking()}>
                    {copied ? "Copied!" : "Copy code"}
                  </button>
                </div>
                <div className="rs2-select">
                  <input
                    className="rs2-code"
                    style={{ width: "100%", maxWidth: 340, background: "rgba(255,255,255,.04)" }}
                    value={trackedCode}
                    onChange={(e) => setTrackedCode(e.target.value.slice(0, 24))}
                    placeholder="Link a pack code (optional)…"
                    aria-label="Campaign pack tracking code"
                  />
                </div>
                <p className="rs2-note">
                  Copy the code and add it to the end of links in your campaign (e.g.
                  yourwebsite.com/menu?ref={trackingCode}), or ask customers to mention it when they
                  visit — then log what came in below. Attribution is manual; nothing is tracked
                  automatically.
                </p>

                {savedPack && (
                  <details className="rs2-pack">
                    <summary>Saved pack from the Marketing toolkit</summary>
                    <div className="rs2-pack-body">
                      {packLines(savedPack).map((line, i) => (
                        <p className="rs2-pack-line" key={i}>{line}</p>
                      ))}
                      <div className="rs2-select">
                        <button type="button" className="rs2-btn" onClick={downloadPackText}>
                          Download pack text
                        </button>
                      </div>
                    </div>
                  </details>
                )}

                <div className="rs2-grid">
                  {numField("views", "Views")}
                  {numField("enquiries", "Enquiries")}
                  {numField("orders", "Orders")}
                  {numField("revenue", "Revenue (INR)")}
                  {numField("costs", "Product costs (INR)")}
                  {numField("spend", "Marketing spend (INR)")}
                </div>

                <div className="rs2-stats">
                  <div className="rs2-stat">
                    <b>{inr.format(derived.profit)}</b>
                    <span>Profit</span>
                  </div>
                  <div className="rs2-stat">
                    <b>{derived.roi === null ? "—" : Math.round(derived.roi * 100) + "%"}</b>
                    <span>Marketing ROI</span>
                  </div>
                  <div className="rs2-stat">
                    <b>{String(form.orders)}</b>
                    <span>Orders logged</span>
                  </div>
                </div>
                <p className="rs2-next">{nextStep(form)}</p>

                <div className="rs2-select">
                  <button
                    type="button"
                    className="rs2-btn rs2-btn-primary"
                    onClick={() => void saveResults()}
                    disabled={saving||loading}
                  >
                    {saving ? "Saving…" : "Save results"}
                  </button>
                </div>
                {note && <p className="rs2-note" aria-live="polite">{note}</p>}
                <p className="rs2-note">
                  Results are saved with the campaign (planning records only — nothing is published
                  or sent anywhere).
                </p>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </details>
  );
}
