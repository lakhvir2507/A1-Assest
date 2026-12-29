"use client";
import {copyLanguages,isLanguage,type CopyLanguage} from "@/lib/copyLanguages";
import {aiFetch,inDemo} from "@/lib/demo/client";

import {usePage,Composer} from "./Desk"
import { useContext,useRef,useEffect, useMemo, useState } from "react";
import type { BusinessRow } from "@/lib/business/profile";
import type { Metric } from "@/components/dashboard/Analytics";
import Publish from "./Publish";
import Poster from "./Poster";
import Planner from "./Planner";

import { checkOffer, opportunity as findOpportunity } from "@/lib/opportunity";
import OfferCheck from "./OfferCheck";
const CHANNELS = ["WhatsApp", "Instagram", "Google Business", "SMS", "In-store"];
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function prettyDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
}

type Draft = {
  language?: CopyLanguage;
  product: string;
  channel: string;
  headline: string;
  cta: string;
  caption: string;
  audience: string;
  date: string;
};

export default function Growth({
  business,
  rows,
  today,
  unavailable,
  aiEnabled = false,
}: {
  business: BusinessRow;
  rows: Metric[];
  today: string;
  unavailable: boolean;
  aiEnabled?: boolean;
}) {
  const page=usePage();
  const [copied, setCopied] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<string | null>(null);
  const [posterKey, setPosterKey] = useState(0);
  // business.owner_id is the only stable identifier for this business.
  const storageKey = business.owner_id==="demo"?"lift-demo-draft":`ll-growth-draft-${business.owner_id}`;

  const composer=useContext(Composer)
  const insight = useMemo(() => unavailable ? null : findOpportunity(rows, today, composer.range, business.closed_weekdays ?? []),
    [rows, today, composer.range, business.closed_weekdays, unavailable]);

  const featured = business.products?.find((p) => p.id === business.featured_product_id) ?? business.products?.[0] ?? null;
  const audienceDefault = business.audience?.trim() || "Local walk-in customers";
  const goalLine = business.goal?.trim() || "grow steadily";
  const dayHint = insight ? `this ${insight.quietWeekday}` : `on ${prettyDate(today)}`;

  const initialDraft = (): Draft => ({
    product: featured?.name ?? "",
    channel: (business.channels?.[0] as string) ?? "WhatsApp",
    headline: featured
      ? `${featured.name} is waiting for you in ${business.city || "your neighbourhood"}`
      : `${business.business_name} — ${goalLine} starts here`,
    cta: "Visit us this week",
    caption: `Hi ${business.city || "neighbours"}! ${featured ? `${featured.name}${Number.isFinite(featured.pricePaise) ? " at "+inr.format(featured.pricePaise / 100) : ""} is one of our favourites` : `We'd love to see you at ${business.business_name}`}. Pop in ${dayHint} — we'd be glad to see you.`,
    audience: audienceDefault,
    date: insight?.target ?? today,
  });

  const [draft, setDraft] = useState<Draft>(initialDraft);
  const preferred=isLanguage(business.language) ? business.language : "English";
  const [language,chooseLanguage]=useState<CopyLanguage>(preferred);
  const written=isLanguage(draft.language) ? copyLanguages[draft.language].lang : undefined;

  // Load saved draft once per business (keyed by owner_id).
  useEffect(() => {
    try {
      const raw = (business.owner_id==="demo"?sessionStorage:localStorage).getItem(storageKey);
      if(raw){
        const stored=JSON.parse(raw) as Partial<Draft>;
        setDraft({...initialDraft(),...stored});
        if(isLanguage(stored.language))chooseLanguage(stored.language);
      }
    } catch { /* ignore corrupt drafts */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business.owner_id]);

  function saveDraft() {
    try {
      (business.owner_id==="demo"?sessionStorage:localStorage).setItem(storageKey, JSON.stringify(draft));
      setAiNote("Draft saved on this device.");
    } catch {
      setAiNote("Couldn't save the draft on this device.");
    }
  }

  // Planner: load a saved or generated idea into the editor.
  function loadDraft(d: Draft) {
    requestId.current++
    setAiBusy(false)
    setDraft({ ...d });
    chooseLanguage(isLanguage(d.language)?d.language:preferred);
    setRecommendation(null);
    setAiNote(null);
    setCopied(false);
    setPosterKey((k) => k + 1);
  }

  const [item,setItem]=useState(featured?.name ?? "")
  const dialog=useRef<HTMLDialogElement>(null)
  const [previous,remember]=useState<Draft|null>(null)
  const requestId=useRef(0)
  useEffect(()=>{
    const el=dialog.current
    if(!el)return
    if(composer.open){
      setItem(featured?.name ?? "")
      const form = el.querySelector("form")
      form?.reset()
      if (form) {
        const day = form.elements.namedItem("day") as HTMLInputElement
        day.value = insight?.target || today
      }
      if(!el.open)el.showModal()
    }else if(el.open)el.close()
  },[composer.open])
  function start(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const field=(key:string)=>String(form.get(key)||"").trim()
    const product=field("item"),date=field("day"),channel=field("channel"),offer=field("offer")
    if(!product)return
    remember(draft)
    loadDraft({product,date,channel,audience:audienceDefault,headline:offer||product+" at "+business.business_name,
      caption:"Join us at "+business.business_name+" on "+prettyDate(date)+" for "+product+"."+(offer?" "+offer:""),cta:"Visit us on "+prettyDate(date)})
    composer.close()
    window.scrollTo(0,0)
  }
  async function improveWithAi() {
    if (aiBusy) return;
    const turn=++requestId.current
    setAiBusy(true);
    setAiNote(null);
    try {
      const res = await aiFetch("/api/campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          product: draft.product,
          channel: draft.channel,
          date: draft.date,
          headline: draft.headline,
          caption: draft.caption,
          audience: draft.audience,
          cta: draft.cta,
        }),
      });
      if(turn!==requestId.current)return
      if (res.status === 422) {
        setAiNote("The response did not match the language or offer terms. Try again. Your draft is unchanged.");
        return;
      }
      if (res.status === 429) {
        setAiNote("Too many AI requests — try again in a minute. Your draft is unchanged.");
        return;
      }
      if (!res.ok) {
        setAiNote("AI recommendation is unavailable right now — your draft is unchanged.");
        return;
      }
      const data = (await res.json()) as { cta?:unknown; language?:unknown; headline?: unknown; caption?: unknown; recommendation?: unknown };
      if(turn!==requestId.current)return
      const headline = typeof data.headline === "string" ? data.headline.trim() : "";
      const caption = typeof data.caption === "string" ? data.caption.trim() : "";
      const rec = typeof data.recommendation === "string" ? data.recommendation.trim() : "";
      const cta=typeof data.cta==="string" ? data.cta.trim() : "";
      if (!headline || !caption || !rec || !cta || data.language!==language) {
        setAiNote("AI response was incomplete — your draft is unchanged.");
        return;
      }
      remember(draft);
      setDraft((d) => ({ ...d, headline, caption, cta, language }));
      setRecommendation(rec);
      setAiNote("Draft updated in "+language+". Review details before sharing.");
    } catch {
      if(turn!==requestId.current)return
      setAiNote("AI request failed — your draft is unchanged.");
    } finally {
      if(turn===requestId.current)setAiBusy(false);
    }
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(draft.caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setAiNote("Copy failed — select the caption text manually.");
    }
  }

  const opportunity = unavailable
    ? `Campaign goal for ${business.business_name} — ${goalLine}. Log a few more days to unlock weekday timing advice.`
    : insight
      ? `${insight.quietWeekday} averages ${inr.format(insight.quietAvg / 100)} versus ${inr.format(insight.otherAvg / 100)} on other comparable open days over ${composer.range} days. A campaign landing ${prettyDate(insight.target)} could lift your slowest open day.`
      : composer.range === 7 ? "Choose 30 or 90 days in Overview to compare weekdays." : "No single quiet day stands out. Compare at least two open weekdays with two entries each.";

  const product = business.products?.find(p=>p.name.toLowerCase()===(draft.product??"").trim().toLowerCase());
  const discounts = Array.from(new Set(Array.from((draft.headline??"").concat(" ",draft.caption??"")
    .matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:off|discount|(?:की )?छूट|ਆਫ਼?|ਦੀ ਛੋਟ|ਛੋਟ|सूट|છૂટ|ছাড়|தள்ளுபடி)/gi),m=>Number(m[1]))));
  const margin = product && product.unitCostPaise != null && discounts.length===1
    ? checkOffer(product.pricePaise,product.unitCostPaise,discounts[0],0,0) : null;
  const targetingQuietDay = insight && draft.date &&
    new Date(draft.date).getUTCDay()===new Date(insight.target).getUTCDay();
  const closedDay = draft.date && business.closed_weekdays?.includes(
    new Date(draft.date).toLocaleDateString("en-US",{weekday:"long",timeZone:"UTC"}));
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    {
      requestId.current++;
      setAiBusy(false);
      setRecommendation(null);
      setAiNote(null);
      const value = e.target.value;
      setDraft(d => ({ ...d, [k]: value }));
    };

  return (
    <section className="gr-root gr-open">
      <style>{`
        .gr-root{margin-bottom:20px;border:1px solid rgba(152,245,205,.22);border-radius:16px;background:linear-gradient(180deg,#12151b,#0e1015);overflow:hidden}
        .gr-strip{display:flex;align-items:center;gap:14px;width:100%;padding:14px 18px;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
        .gr-strip:hover{background:rgba(152,245,205,.04)}
        .gr-spark{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:#98f5cd;background:rgba(152,245,205,.12)}
        .gr-opp{flex:1;min-width:0}
        .gr-opp-title{margin:0;font-size:14.5px;font-weight:680;color:#eef1f4}
        .gr-opp-why{margin:3px 0 0;font-size:12.5px;color:#8f98a2;overflow-wrap:anywhere}
        .gr-cta{flex:none;border-radius:999px;padding:8px 16px;font-size:13px;font-weight:600;background:#98f5cd;color:#07130d;border:0;white-space:nowrap}
        .gr-studio{padding:18px;border-top:1px solid rgba(255,255,255,.07);display:grid;gap:16px;grid-template-columns:1.6fr 1fr}
        .gr-fields{display:grid;gap:12px;min-width:0}
        .gr-field{display:grid;gap:5px;min-width:0}
        .gr-field label{font-size:12px;font-weight:600;color:#a7afb9}
        .gr-field input,.gr-field textarea,.gr-field select{width:100%;padding:9px 11px;font:inherit;font-size:13.5px;color:#f2f4f6;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.11);border-radius:10px;color-scheme:dark}
        .gr-field textarea{min-height:96px;resize:vertical}
        .gr-field input:focus,.gr-field textarea:focus,.gr-field select:focus{outline:none;border-color:rgba(152,245,205,.6);box-shadow:0 0 0 3px rgba(152,245,205,.15)}
        .gr-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .gr-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
        .gr-btn-ghost{border-radius:999px;padding:8px 16px;font-size:13px;font-weight:600;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#d6dbe0;cursor:pointer}
        .gr-btn-ghost:disabled{opacity:.5;cursor:not-allowed}
        .gr-note{margin:0;font-size:12px;color:#8f98a2;min-height:16px}
        .gr-rec{margin:0;padding:12px 14px;font-size:13px;line-height:1.55;color:#bdf5da;background:rgba(152,245,205,.08);border:1px solid rgba(152,245,205,.28);border-radius:10px;overflow-wrap:anywhere}
        .gr-rec-label{display:block;margin-bottom:4px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#98f5cd}
        .gr-preview{min-width:0;display:grid;gap:10px;align-content:start}
        .gr-poster-wrap{border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,.08)}
        .gr-copy-btn{align-self:start}
        @media(max-width:900px){.gr-studio{grid-template-columns:minmax(0,1fr)}.gr-cta{white-space:normal}}
        @media(max-width:600px){.gr-row{grid-template-columns:minmax(0,1fr)}.gr-strip{flex-wrap:wrap}.gr-opp{flex:1 1 100%}}
        @media(prefers-reduced-motion:reduce){.gr-root *{transition:none!important}}
      `}</style>

      <dialog className="newCampaign" ref={dialog} aria-labelledby="campaignTitle" onCancel={composer.close}>
       <form key={String(composer.open)} onSubmit={start}>
        <button className="ncClose" type="button" aria-label="Close campaign dialog" onClick={composer.close}>×</button>
        <small>{business.business_name}</small>
        <h2 id="campaignTitle">Create campaign</h2>
        <p>Choose what to promote. You can edit the draft before saving or sharing.</p>
        <label>Product or service<input autoFocus name="item" onChange={e=>setItem(e.target.value)} list="menuChoices" required pattern=".*\S.*" maxLength={90} defaultValue={featured?.name||""} placeholder="e.g. Iced coffee"/></label>
        <datalist id="menuChoices">{business.products?.map((p,i)=><option key={i} value={p.name}/>)}</datalist>
        <label>Offer or headline (optional)<input name="offer" maxLength={100} placeholder="e.g. 10% off Tuesday coffee"/></label>
        <div className="ncPair"><label>Channel<select name="channel" defaultValue={initialDraft().channel}>{CHANNELS.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Campaign date<input required type="date" name="day" min={today} defaultValue={insight?.target||today}/></label></div>
        {insight&&<small>Suggested day · {insight.quietWeekday} has your lowest average sales.</small>}
        <OfferCheck key={item} product={business.products?.find(p=>p.name.toLowerCase()===item.trim().toLowerCase())} />
        <div className="ncButtons"><button type="button" onClick={composer.close}>Cancel</button><button type="submit">Continue to draft →</button></div>
       </form>
      </dialog>
      {previous&&page==="create"&&<div className="draftReady" role="status">Draft ready. Review it, then save it to your campaigns. <button type="button" onClick={()=>{loadDraft(previous);remember(null)}}>Undo</button></div>}
      <div className="gr-strip">
        <span className="gr-spark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
            <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
          </svg>
        </span>
        <span className="gr-opp">
          <span className="gr-opp-title">
            {insight && !unavailable
              ? `Opportunity: lift your ${insight.quietWeekday}s`
              : unavailable
                ? "Growth suggestion for your goal"
                : "Start with your business goal"}
          </span>
          <span className="gr-opp-why">{opportunity}</span>
        </span>
      </div>
      <div className="studio-links">
       <a href="#create">Draft</a><a href="#posters">Poster</a><a href="#reels">Reel</a><a href="#publish">Publish</a>
      </div>
        <div className="gr-studio" data-section={page}>
          <div className="gr-fields">
            <Planner
              owner={business.owner_id}
              draft={draft}
              onLoad={d=>{remember(null);loadDraft(d);location.hash="create"}}
              onNew={()=>{location.hash="new"}}
            />
            <div className="gr-field">
              <label htmlFor="gr-product">Featured product</label>
              <input id="gr-product" value={draft.product} onChange={set("product")} placeholder="e.g. Filter coffee combo" />
            </div>
            <div className="gr-row">
              <div className="gr-field">
                <label htmlFor="gr-channel">Channel</label>
                <select id="gr-channel" value={draft.channel} onChange={set("channel")}>
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="gr-field">
                <label htmlFor="gr-date">Campaign date</label>
                <input id="gr-date" type="date" min={today} value={draft.date} onChange={set("date")} />
              </div>
            </div>
            <div className="gr-field">
              <label htmlFor="gr-audience">Audience</label>
              <input id="gr-audience" value={draft.audience} onChange={set("audience")} />
            </div>
            <div className="gr-field">
              <label htmlFor="gr-headline">Headline</label>
              <input id="gr-headline" lang={written} value={draft.headline} onChange={set("headline")} />
            </div>
            <div className="gr-field">
              <label htmlFor="gr-cta">Call to action</label>
              <input id="gr-cta" lang={written} value={draft.cta} onChange={set("cta")} />
            </div>
            <div className="gr-field caption-field">
              <label htmlFor="gr-caption">Caption</label>
              <textarea id="gr-caption" lang={written} value={draft.caption} onChange={set("caption")} />
              {business.owner_id==="demo"?<p>Preview only. Copy the caption below or export a poster. Publishing is off in the demo.</p>:<Publish caption={draft.caption} change={caption=>setDraft(d=>({...d,caption}))}/>}
            </div>
            {page==="create" && <details className="growthCard rationale">
              <summary>Why this campaign?</summary>
              <p><strong>Product · </strong>{draft.product || "Choose a product"}. {product && product.id===featured?.id
                ? "This is your featured or default menu item. Daily totals cannot tell us which product sells best."
                : product ? "Selected from your menu." : "Check availability and pricing before posting."}</p>
              <p><strong>Timing · </strong>{closedDay ? "Your business is normally closed on this day. Pick another date or confirm special hours."
                : targetingQuietDay && insight ? `${insight.count} logged ${insight.quietWeekday}s averaged ${Math.round(insight.gap)}% less revenue than comparable open days. Test this date against last week.`
                : insight ? `Your draft uses a different day. ${insight.quietWeekday} is the quietest weekday in the selected range.` : opportunity}</p>
              <p><strong>Audience · </strong>{draft.audience || "Choose an audience"} via {draft.channel}. {draft.audience===audienceDefault && business.audience
                ? "This audience comes from your profile." : "This is a draft targeting choice."} Verify it with a unique redemption code.</p>
              <p><strong>Offer risk · </strong>{margin ? `${discounts[0]}% off leaves ₹${(margin.margin/100).toFixed(2)} per item before ad spend. ${margin.margin<=0?"No positive margin. Reduce the discount before publishing.":"Check how many extra sales cover ad spend and discounts on regular orders."}`
                : discounts.length ? "Check the unit cost and use a single whole-number discount to estimate margin."
                : "No single percentage-off offer detected. Verify costs for bundles or special prices."}</p>
              <a href="#offers">Compare two offers →</a>
            </details>}
            {aiEnabled && page==="create" && <div className="gr-field">
              <label htmlFor="gr-language">AI copy language</label>
              <select id="gr-language" value={language} disabled={aiBusy}
                onChange={e=>{if(isLanguage(e.target.value))chooseLanguage(e.target.value);setAiNote(null);}}>
                {Object.keys(copyLanguages).map(name=><option key={name}>{name}</option>)}
              </select>
              <small>Get AI recommendation updates the headline, caption and call to action. Save each language as a separate campaign.</small>
            </div>}
            {recommendation && (
              <div className="gr-rec" role="status">
                <span className="gr-rec-label">AI recommendation</span>
                {recommendation}
              </div>
            )}
            <div className="gr-actions">
              <button type="button" className="gr-cta" onClick={saveDraft}>Save on device</button>
              {aiEnabled && (
                <button
                  type="button"
                  className="gr-btn-ghost"
                  onClick={improveWithAi}
                  disabled={aiBusy}
                  title="Sends your draft and marketing profile to the configured AI providers for a recommendation"
                >
                  {aiBusy ? "Getting recommendation…" : "Get AI recommendation"}
                </button>
              )}
              <button type="button" className="gr-btn-ghost gr-copy-btn" onClick={copyCaption}>
                {copied ? "Copied!" : "Copy caption"}
              </button>
            </div>
            <p className="gr-note" aria-live="polite">{aiNote ?? ""}</p>
          </div>

          <div className="gr-preview">
            <div className="gr-poster-wrap">
              <Poster
                key={posterKey}
                name={business.business_name}
                city={business.city ?? ""}
                headline={draft.headline}
                cta={draft.cta}
                product={draft.product}
                aiEnabled={aiEnabled}
              />
            </div>
          </div>
        </div>
    </section>
  );
}
