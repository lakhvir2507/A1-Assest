"use client";
import {aiFetch,inDemo} from "@/lib/demo/client";
import {sampleClient} from "@/lib/demo/client";

import {usePage} from "./Desk"
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Product = { name: string; pricePaise: number; unitCostPaise?: number | null };
type Pack = {
  title: string; promotion: string; reelScript: string; shots: string[]; caption: string;
  story: string; whatsapp: string; googlePost: string; posterHeadline: string; postTime: string;
  checklist: string[]; trackingCode: string;
};
type Reviews = { positive: string; negative: string; reviewRequest: string; quickReplies: { label: string; text: string }[] };

const PROBLEMS: [string, string][] = [
  ["slow_hours", "Slow hours"], ["launch", "New launch"], ["festival", "Festival season"],
  ["competitor", "Competitor nearby"], ["reviews", "More reviews"], ["retention", "Repeat customers"],
  ["slots", "Empty slots"], ["clearance", "Clear stock"],
];
const LANGS = ["English", "Hindi", "Punjabi", "Hinglish"];
const DEMO_KINDS = ["cafe", "salon", "coaching"] as const;
type DemoKind = (typeof DEMO_KINDS)[number];

function inr(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}
function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function blank(iso: string) {
  return !iso || iso.length !== 10;
}

// Fixed-date Indian/Punjabi occasions. Variable-date festivals appear too —
// the owner picks the date manually (dates shift by year).
const FIXED_FESTIVALS: [string, number, number][] = [
  ["Lohri", 1, 13], ["Republic Day", 1, 26], ["Holi", 3, 4], ["Vaisakhi", 4, 14],
  ["Independence Day", 8, 15], ["Diwali", 11, 8], ["Guru Nanak Jayanti", 11, 24], ["Christmas", 12, 25],
];
const VARIABLE_FESTIVALS = ["Karwa Chauth", "Raksha Bandhan", "Navratri", "Eid", "Baisakhi Mela"];

/** Next upcoming occurrence of each fixed-date festival from today. */
function nextFixedFestivals(today: string): [string, string][] {
  if (blank(today)) return [];
  const y = Number(today.slice(0, 4));
  const out: [string, string][] = [];
  for (const [name, m, d] of FIXED_FESTIVALS) {
    const mm = String(m).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    let date = `${y}-${mm}-${dd}`;
    if (date < today) date = `${y + 1}-${mm}-${dd}`;
    out.push([name, date]);
  }
  out.sort((a, b) => (a[1] < b[1] ? -1 : 1));
  return out;
}

// ---- Deterministic localized quick replies (never AI-invented) ----
type QuickStrings = Record<string, string>;
function quickReplies(lang: string, productName: string, city: string, priceText: string): QuickStrings[] {
  const p = productName || "this item";
  const c = city || "our area";
  const maps: Record<string, QuickStrings[]> = {
    English: [
      { label: "Price", text: `${p} is ${priceText}. Happy to walk you through the full options when you visit!` },
      { label: "Timing", text: "Which day works best for you? We'll confirm our hours for that day right away." },
      { label: "Location", text: `You'll find us in ${c} — search our name on maps for directions.` },
      { label: "Booking", text: "Share your preferred time and we'll check availability and confirm right back." },
      { label: "Thanks", text: "Thank you so much — hope to see you again soon!" },
    ],
    Hindi: [
      { label: "Price", text: `${p} की कीमत ${priceText} है। आइए, बाकी विकल्प भी बता दें!` },
      { label: "Timing", text: "आपको कौन-सा दिन ठीक लगेगा? उस दिन का समय हम तुरंत बता देंगे।" },
      { label: "Location", text: `हम ${c} में हैं — नक्शे में हमारा नाम खोजिए।` },
      { label: "Booking", text: "अपना पसंदीदा समय बताइए, हम उपलब्धता देखकर तुरंत पुष्टि करेंगे।" },
      { label: "Thanks", text: "बहुत धन्यवाद — जल्दी फिर मिलेंगे!" },
    ],
    Punjabi: [
      { label: "Price", text: `${p} ਦੀ ਕੀਮਤ ${priceText} ਹੈ। ਆਓ, ਬਾਕੀ ਚੋਣਾਂ ਵੀ ਦੱਸ ਦੀਏ!` },
      { label: "Timing", text: "ਤੁਹਾਨੂੰ ਕਿਹੜਾ ਦਿਨ ਠੀਕ ਲੱਗਦਾ ਹੈ? ਉਸ ਦਿਨ ਦਾ ਸਮਾਂ ਅਸੀਂ ਫ਼ੌਰਨ ਦੱਸ ਦੇਵਾਂਗੇ।" },
      { label: "Location", text: `ਅਸੀਂ ${c} ਵਿੱਚ ਹਾਂ — ਨਕਸ਼ੇ ਵਿੱਚ ਸਾਡਾ ਨਾਮ ਲੱਭੋ।` },
      { label: "Booking", text: "ਆਪਣਾ ਪਸੰਦੀਦਾ ਸਮਾਂ ਦੱਸੋ, ਅਸੀਂ ਜਗ੍ਹਾ ਵੇਖ ਕੇ ਫ਼ੌਰਨ ਪੁਸ਼ਟੀ ਕਰਾਂਗੇ।" },
      { label: "Thanks", text: "ਬਹੁਤ ਧੰਨਵਾਦ — ਜਲਦੀ ਫਿਰ ਮਿਲਾਂਗੇ!" },
    ],
    Hinglish: [
      { label: "Price", text: `${p} ki price ${priceText} hai. Visit karo, poora menu dikhate hain!` },
      { label: "Timing", text: "Kaunsa day theek rahega? Us din ka timing hum turant confirm karenge." },
      { label: "Location", text: `Hum ${c} mein hain — maps par humara naam search karo.` },
      { label: "Booking", text: "Apna preferred time batao, hum availability check karke confirm kar denge." },
      { label: "Thanks", text: "Bahut shukriya — jaldi milte hain!" },
    ],
  };
  return maps[lang] ?? maps.English;
}

// ---- Offline demo packs: no free offers, no discounts ----
const DEMO_PACKS: Record<DemoKind, Pack> = {
  cafe: {
    title: "Sample: Midweek Comeback (Cafe)",
    promotion: "Reserve a table midweek and we'll keep the corner seat by the window ready — a reserved spot, not a discount.",
    reelScript: "0-3s: empty corner seat in warm light. 3-8s: barista preparing the featured drink. 8-13s: friends settling in, first sip. 13-15s: logo + 'Reserve your Wednesday'.",
    shots: ["Wide: cafe corner golden hour", "Close: drink prepared", "Mid: guests settled in", "End card: brand + day"],
    caption: "Wednesdays feel better with your corner seat waiting. #LocalCafe #MidweekMotive",
    story: "Poll sticker: 'Wednesday plans?' with two options + a countdown sticker.",
    whatsapp: "Hi! Your midweek corner seat is waiting — reply to reserve for this Wednesday.",
    googlePost: "Midweek plans? Reserve your favourite corner seat for Wednesday.",
    posterHeadline: "Your seat, reserved.",
    postTime: "Tuesday 7–9 PM (plan ahead)",
    checklist: ["Confirm staffing for Wednesday", "Post reel Tuesday evening", "Send WhatsApp Tuesday", "Update Google profile", "Track reservations", "Greet guests by name"],
    trackingCode: "LL-DEMO-CAFE01",
  },
  salon: {
    title: "Sample: Quiet-Hour Glow (Salon)",
    promotion: "Book a quiet-hour appointment and get first pick of the day's schedule — early slots, zero rush.",
    reelScript: "0-3s: calm empty chair. 3-8s: stylist prepping tools. 8-13s: relaxed client moment. 13-15s: logo + 'Book your quiet hour'.",
    shots: ["Wide: salon interior calm", "Close: tools laid out", "Mid: relaxed client", "End card: brand + booking"],
    caption: "Quiet hours, full attention. Book the first slot of the day. #SalonCalm #QuietHour",
    story: "Countdown sticker to tomorrow's first appointment slot.",
    whatsapp: "Hi! Our first slots of the day are the calmest — reply to book your quiet-hour appointment.",
    googlePost: "Enjoy a calm start: first appointments of the day get our fullest attention.",
    posterHeadline: "First slot, fullest attention.",
    postTime: "Monday 6–8 PM (plan ahead)",
    checklist: ["Block quiet-hour slots", "Post reel Monday evening", "Send WhatsApp Monday", "Update Google hours", "Track bookings", "Note repeat clients"],
    trackingCode: "LL-DEMO-SLN02",
  },
  coaching: {
    title: "Sample: Study-Plan Spotlight (Coaching)",
    promotion: "Attend a free-flow doubt session this week — bring your questions, leave with a written study plan.",
    reelScript: "0-3s: desk with notes. 3-8s: tutor explaining at the board. 8-13s: student nodding, writing plan. 13-15s: logo + 'Bring your doubts'.",
    shots: ["Wide: classroom setup", "Close: notes and plan sheet", "Mid: tutor and student", "End card: brand + session day"],
    caption: "Bring your doubts, leave with a plan. This week's doubt session is open. #StudyPlan #DoubtSession",
    story: "Question sticker: 'Which topic should we cover this week?'",
    whatsapp: "Hi! This week's doubt session is open — reply with the topic you want covered.",
    googlePost: "Doubt session this week: bring your questions, leave with a written study plan.",
    posterHeadline: "Doubts in, plan out.",
    postTime: "Sunday 10–11 AM (plan ahead)",
    checklist: ["Pick session topic", "Post reel Saturday evening", "Send WhatsApp Saturday", "Prepare plan sheets", "Track attendance", "Share plan with students"],
    trackingCode: "LL-DEMO-CCH03",
  },
};

export default function Marketing({
  owner,
  name,
  city,
  products,
  today,
}: {
  owner: string;
  name: string;
  city: string;
  products: Product[];
  today: string;
}) {
  const view=usePage()
  const tab=view==="reviews"?"reviews":view==="festivals"?"festivals":"pack"

  const [demo, setDemo] = useState(false);
  const [demoKind, setDemoKind] = useState<DemoKind>("cafe");
  const [problem, setProblem] = useState("slow_hours");
  const [goal, setGoal] = useState("");
  const [windowDays, setWindowDays] = useState(7);
  const [product, setProduct] = useState(products[0]?.name ?? "");
  const [language, setLanguage] = useState("English");
  const [pack, setPack] = useState<Pack | null>(null);
  const [reviews, setReviews] = useState<Reviews | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [festival, setFestival] = useState("");
  const [festivalDate, setFestivalDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const upcoming = useMemo(() => nextFixedFestivals(today), [today]);
  const festivalOptions = useMemo(
    () => [...upcoming, ...VARIABLE_FESTIVALS.map((n) => [n, ""] as [string, string])],
    [upcoming]
  );
  const effectiveFestivalDate = festivalDate || (upcoming.find(([n]) => n === festival)?.[1] ?? "");
  const reminder = !blank(effectiveFestivalDate) ? addDays(effectiveFestivalDate, -7) : "";
  const reminderValid = reminder !== "" && reminder >= today;

  const featured = products.find((pr) => pr.name === product) ?? null;
  const priceText = featured ? inr(featured.pricePaise) : "on the board";

  // Clear stale AI/demo output whenever inputs that define it change.
  useEffect(() => {
    setPack(null);
    setReviews(null);
    setSaved(false);
    setNote(null);
  }, [demo, demoKind, problem, goal, windowDays, product, language, festival, festivalDate]);

  async function generate(kind: "pack" | "reviews") {
    if (busy) return;
    if (demo) {
      if (kind === "pack") {
        setPack(DEMO_PACKS[demoKind]);
      } else {
        const qr = quickReplies(language, product, city, priceText);
        setReviews({
          positive: "Sample: Thank you so much for the kind words — we're glad you enjoyed your visit and hope to see you again soon!",
          negative: "Sample: We're sorry your visit didn't go as expected. We'd genuinely like to make it right — please reach out so we can hear more.",
          reviewRequest: "Sample: If you enjoyed your visit, a short review would mean a lot to our small team. Thank you!",
          quickReplies: qr.map((q) => ({ label: q.label, text: q.text })),
        });
      }
      setNote("Sample content (demo mode — nothing was sent to any AI).");
      return;
    }
    setBusy(true);
    setNote("Generating…");
    try {
      const res = await aiFetch("/api/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind, problem, goal, windowDays, product, language, name, city,
          occasion: problem === "festival" ? festival : "",
          occasionDate: problem === "festival" ? effectiveFestivalDate : "",
        }),
      });
      if (res.status === 429) { setNote("Too many requests — try again in a minute."); return; }
      if(inDemo()&&!res.ok){
        if(kind==="pack")setPack(DEMO_PACKS.cafe)
        else setReviews({positive:"Thank you for stopping by!",negative:"We are sorry to hear this. Could you share more about your visit?",reviewRequest:"How was your visit to Maple Cafe?",quickReplies:[]})
        setNote("Sample content · Live request unavailable.")
        return
      }
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setNote(d.error ?? "Generation is unavailable right now.");
        return;
      }
      const d = (await res.json()) as Record<string, unknown>;
      const s = (v: unknown, fb: string) => (typeof v === "string" && v.trim() ? v.trim() : fb);
      if (kind === "reviews") {
        // Deterministic quick replies from approved localized strings.
        const qr = quickReplies(language, product, city, priceText);
        setReviews({
          positive: s(d.positive, ""),
          negative: s(d.negative, ""),
          reviewRequest: s(d.reviewRequest, ""),
          quickReplies: qr.map((q) => ({ label: q.label, text: q.text })),
        });
      } else {
        const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []);
        setPack({
          title: s(d.title, ""),
          promotion: s(d.promotion, ""),
          reelScript: s(d.reelScript, ""),
          shots: arr(d.shots),
          caption: s(d.caption, ""),
          story: s(d.story, ""),
          whatsapp: s(d.whatsapp, ""),
          googlePost: s(d.googlePost, ""),
          posterHeadline: s(d.posterHeadline, ""),
          postTime: s(d.postTime, ""),
          checklist: arr(d.checklist),
          trackingCode: s(d.trackingCode, "LL-LOCAL-0000"),
        });
      }
      setNote(null);
    } catch {
      setNote("Request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setNote("Copy failed — select the text manually.");
    }
  }

  function downloadTxt(filename: string, text: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadIcs() {
    if (blank(effectiveFestivalDate) || !reminderValid) {
      setNote("Pick an upcoming date first — past reminders can't be created.");
      return;
    }
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LocalLift AI//EN",
      "BEGIN:VEVENT",
      "UID:" + owner + "-" + reminder + "@locallift",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART;VALUE=DATE:" + reminder.replace(/-/g, ""),
      "SUMMARY:Start " + festival + " campaign (" + name + ")",
      "DESCRIPTION:7-day reminder before " + festival + ". Featured: " + product,
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    downloadTxt(festival.toLowerCase().replace(/\s+/g, "-") + "-reminder.ics", ics);
  }

  async function savePackToLibrary() {
    if (!pack || saving || saved || demo) return;
    setSaving(true);
    setNote(null);
    try {
      const supabase = (owner==="demo"?sampleClient():createClient());
      const draft = {
        headline: pack.posterHeadline || pack.title,
        caption: pack.caption,
        product,
        date: today,
        cta: "Visit us",
        audience: "Local customers",
        channel: "Instagram",
        trackingCode: pack.trackingCode,
        pack,
      };
      const { error } = await supabase
        .from("campaigns")
        .insert({ owner_id: owner, status: "Draft", draft });
      if (error) {
        setNote("Couldn't save to your library — " + (error.message || "try again."));
        return;
      }
      setSaved(true);
      setNote("Saved to your campaign library — refresh the library in the Growth Studio to see it.");
    } catch {
      setNote("Couldn't save to your library — try again.");
    } finally {
      setSaving(false);
    }
  }

  function packText(p: Pack) {
    return [
      p.title, "", "Promotion: " + p.promotion, "",
      "Reel script (15s):", p.reelScript, "", "Shots:", ...p.shots.map((s, i) => (i + 1) + ". " + s), "",
      "Caption:", p.caption, "", "Story:", p.story, "", "WhatsApp:", p.whatsapp, "",
      "Google post:", p.googlePost, "", "Poster headline: " + p.posterHeadline, "",
      "Suggested posting time: " + p.postTime, "", "Checklist:", ...p.checklist.map((c) => "[ ] " + c),
      "", "Tracking code: " + p.trackingCode,
    ].join("\n");
  }

  const reviewsText = (r: Reviews) =>
    ["Reply to positive review:", r.positive, "", "Reply to negative review:", r.negative, "",
     "Review request:", r.reviewRequest, "", "Quick replies:", ...r.quickReplies.map((q) => q.label + ": " + q.text)].join("\n");

  return (
    <details id="marketing" className="mk-root" open>
      <style>{`
        .mk-root{margin-bottom:20px;border:1px solid rgba(152,245,205,.2);border-radius:16px;background:linear-gradient(180deg,#12151b,#0e1015);overflow:hidden}
        .mk-root>summary{cursor:pointer;padding:15px 18px;font-size:15px;font-weight:700;color:#eef1f4;list-style:none;display:flex;align-items:center;gap:10px}
        .mk-root>summary::before{content:"▸";color:#98f5cd;transition:transform .15s}
        .mk-root[open]>summary::before{transform:rotate(90deg)}
        .mk-body{padding:0 18px 18px;display:grid;gap:12px;min-width:0}
        .mk-tabs{display:inline-flex;gap:3px;padding:3px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);width:fit-content;max-width:100%;flex-wrap:wrap}
        .mk-tabs button{border:0;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:600;background:transparent;color:#a7afb9;cursor:pointer}
        .mk-tabs button[aria-pressed="true"]{background:rgba(152,245,205,.16);color:#bdf5da}
        .mk-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
        .mk-field{display:grid;gap:4px;min-width:0}
        .mk-field label{font-size:11.5px;font-weight:600;color:#a7afb9}
        .mk-field input,.mk-field select{width:100%;padding:8px 10px;font:inherit;font-size:13px;color:#f2f4f6;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.11);border-radius:9px;color-scheme:dark}
        .mk-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
        .mk-btn{border-radius:999px;padding:8px 16px;font-size:12.5px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d6dbe0}
        .mk-btn-primary{background:#98f5cd;color:#07130d;border-color:transparent}
        .mk-btn:disabled{opacity:.5;cursor:not-allowed}
        .mk-note{margin:0;font-size:11.5px;color:#8f98a2;min-height:14px;overflow-wrap:anywhere}
        .mk-warn{color:#f4c98f}
        .mk-ok{color:#bdf5da}
        .mk-card{padding:13px 15px;border-radius:11px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);display:grid;gap:6px;min-width:0}
        .mk-label{font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#98f5cd}
        .mk-text{font-size:13px;color:#d6dbe0;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
        .mk-item-actions{display:flex;gap:6px;flex-wrap:wrap}
        .mk-mini{border-radius:999px;padding:4px 11px;font-size:11px;font-weight:600;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:transparent;color:#bdf5da}
        .mk-check{display:grid;gap:5px}
        .mk-check label{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:#d6dbe0;cursor:pointer}
        .mk-check input{accent-color:#98f5cd}
        .mk-code{font-family:ui-monospace,monospace;font-size:12px;color:#bdf5da;background:rgba(152,245,205,.08);border-radius:8px;padding:4px 10px;display:inline-block}
        @media(max-width:700px){.mk-form{grid-template-columns:minmax(0,1fr)}}
        @media(prefers-reduced-motion:reduce){.mk-root *{transition:none!important}}
      `}</style>

      <summary>Marketing toolkit</summary>
      <div className="mk-body">


        {tab === "pack" && (
          <>
            <div className="mk-form">
              <div className="mk-field">
                <label htmlFor="mk-problem">Business problem</label>
                <select id="mk-problem" value={problem} onChange={(e) => setProblem(e.target.value)}>
                  {PROBLEMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="mk-field">
                <label htmlFor="mk-goal">Goal (optional)</label>
                <input id="mk-goal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. fill weekday afternoons" />
              </div>
              <div className="mk-field">
                <label htmlFor="mk-window">Window (days)</label>
                <input id="mk-window" type="number" min={1} max={30} value={windowDays} onChange={(e) => setWindowDays(Math.max(1, Math.min(30, Number(e.target.value) || 7)))} />
              </div>
              <div className="mk-field">
                <label htmlFor="mk-product">Featured product</label>
                <select id="mk-product" value={product} onChange={(e) => setProduct(e.target.value)}>
                  {products.map((pr) => <option key={pr.name} value={pr.name}>{pr.name} · {inr(pr.pricePaise)}</option>)}
                </select>
              </div>
              <div className="mk-field">
                <label htmlFor="mk-lang">Language</label>
                <select id="mk-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              {problem === "festival" && (
                <div className="mk-field">
                  <label htmlFor="mk-occasion">Occasion</label>
                  <select id="mk-occasion" value={festival} onChange={(e) => setFestival(e.target.value)}>
                    <option value="">Choose…</option>
                    {festivalOptions.map(([n, d]) => <option key={n} value={n}>{n}{d ? " · " + d : " · pick date"}</option>)}
                  </select>
                </div>
              )}
            </div>
            {problem === "festival" && (
              <div className="mk-form">
                <div className="mk-field">
                  <label htmlFor="mk-odate">Occasion date (editable)</label>
                  <input id="mk-odate" type="date" min={today} value={festivalDate || effectiveFestivalDate} onChange={(e) => setFestivalDate(e.target.value)} />
                </div>
              </div>
            )}
            <div className="mk-actions">
              <button type="button" className="mk-btn mk-btn-primary" onClick={() => void generate("pack")} disabled={busy || !product}>
                {busy ? "Generating…" : "Generate campaign pack"}
              </button>
              <label className="mk-btn" style={{ cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
                Demo sample mode
              </label>
              {demo && (
                <select aria-label="Demo pack type" value={demoKind} onChange={(e) => setDemoKind(e.target.value as DemoKind)} style={{ padding: "6px 10px", borderRadius: 999, background: "rgba(255,255,255,.05)", color: "#d6dbe0", border: "1px solid rgba(255,255,255,.1)", font: "inherit", fontSize: 12 }}>
                  {DEMO_KINDS.map((k) => <option key={k} value={k}>{k === "cafe" ? "Café" : k === "salon" ? "Salon" : "Coaching"}</option>)}
                </select>
              )}
            </div>
            <p className={"mk-note" + (note && note.includes("Demo") ? " mk-warn" : "")} aria-live="polite">{note ?? ""}</p>

            {pack && (
              <>
                <div className="mk-card">
                  <span className="mk-label">Campaign</span>
                  <span className="mk-text" style={{ fontWeight: 700, color: "#eef1f4" }}>{pack.title}</span>
                  <span className="mk-code">Tracking: {pack.trackingCode}</span>
                  <div className="mk-item-actions">
                    <button type="button" className="mk-mini" onClick={() => void copy(packText(pack), "all")}>{copied === "all" ? "Copied!" : "Copy all"}</button>
                    <button type="button" className="mk-mini" onClick={() => downloadTxt("campaign-pack.txt", packText(pack))}>Download txt</button>
                    {!demo && (
                      <button type="button" className="mk-mini" onClick={() => void savePackToLibrary()} disabled={saving || saved}>
                        {saved ? "Saved ✓" : saving ? "Saving…" : "Save to library"}
                      </button>
                    )}
                  </div>
                </div>
                {([["Promotion (no discount)", pack.promotion], ["Reel script (15s)", pack.reelScript],
                   ["Caption", pack.caption], ["Story", pack.story], ["WhatsApp", pack.whatsapp],
                   ["Google post", pack.googlePost], ["Poster headline", pack.posterHeadline],
                   ["Posting time", pack.postTime]] as [string, string][]).map(([label, text]) => (
                  <div className="mk-card" key={label}>
                    <span className="mk-label">{label}</span>
                    <span className="mk-text">{text}</span>
                    <div className="mk-item-actions">
                      <button type="button" className="mk-mini" onClick={() => void copy(text, label)}>{copied === label ? "Copied!" : "Copy"}</button>
                    </div>
                  </div>
                ))}
                {pack.shots.length > 0 && (
                  <div className="mk-card">
                    <span className="mk-label">Shot list</span>
                    <span className="mk-text">{pack.shots.map((s, i) => (i + 1) + ". " + s).join("\n")}</span>
                    <div className="mk-item-actions">
                      <button type="button" className="mk-mini" onClick={() => void copy(pack.shots.map((s, i) => (i + 1) + ". " + s).join("\n"), "shots")}>{copied === "shots" ? "Copied!" : "Copy"}</button>
                    </div>
                  </div>
                )}
                {pack.checklist.length > 0 && (
                  <div className="mk-card">
                    <span className="mk-label">Checklist</span>
                    <div className="mk-check">
                      {pack.checklist.map((c, i) => (
                        <label key={i}><input type="checkbox" /> {c}</label>
                      ))}
                    </div>
                  </div>
                )}
                {note && <p className="mk-note mk-ok" aria-live="polite">{note}</p>}
              </>
            )}
          </>
        )}

        {tab === "reviews" && (
          <>
            <div className="mk-form">
              <div className="mk-field">
                <label htmlFor="mk-lang2">Language</label>
                <select id="mk-lang2" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="mk-actions">
              <button type="button" className="mk-btn mk-btn-primary" onClick={() => void generate("reviews")} disabled={busy}>
                {busy ? "Generating…" : "Generate reply kit"}
              </button>
            </div>
            <p className="mk-note" aria-live="polite">{note ?? "Replies are drafts only — nothing is sent automatically."}</p>
            {reviews && (
              <>
                {([["Reply · positive review", reviews.positive], ["Reply · negative review", reviews.negative], ["Review request", reviews.reviewRequest]] as [string, string][]).map(([label, text]) => (
                  <div className="mk-card" key={label}>
                    <span className="mk-label">{label}</span>
                    <span className="mk-text">{text}</span>
                    <div className="mk-item-actions">
                      <button type="button" className="mk-mini" onClick={() => void copy(text, label)}>{copied === label ? "Copied!" : "Copy"}</button>
                    </div>
                  </div>
                ))}
                <div className="mk-card">
                  <span className="mk-label">Quick replies</span>
                  {reviews.quickReplies.map((q) => (
                    <div className="mk-item-actions" key={q.label} style={{ justifyContent: "space-between", alignItems: "center" }}>
                      <span className="mk-text" style={{ fontSize: 12.5 }}><b>{q.label}:</b> {q.text}</span>
                      <button type="button" className="mk-mini" onClick={() => void copy(q.text, q.label)}>{copied === q.label ? "Copied!" : "Copy"}</button>
                    </div>
                  ))}
                  <div className="mk-item-actions">
                    <button type="button" className="mk-mini" onClick={() => downloadTxt("reply-kit.txt", reviewsText(reviews))}>Download txt</button>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {tab === "festivals" && (
          <>
            <div className="mk-form">
              <div className="mk-field">
                <label htmlFor="mk-fest">Occasion</label>
                <select id="mk-fest" value={festival} onChange={(e) => {
                  setFestival(e.target.value);
                  const fixed = upcoming.find(([n]) => n === e.target.value);
                  setFestivalDate(fixed ? fixed[1] : "");
                }}>
                  <option value="">Choose…</option>
                  {festivalOptions.map(([n, d]) => <option key={n} value={n}>{n}{d ? " · " + d : " · pick date"}</option>)}
                </select>
              </div>
              <div className="mk-field">
                <label htmlFor="mk-fdate">Date (editable)</label>
                <input id="mk-fdate" type="date" min={today} value={festivalDate || effectiveFestivalDate} onChange={(e) => setFestivalDate(e.target.value)} />
              </div>
            </div>
            <p className="mk-note">
              {!festival
                ? "Pick an occasion — fixed-date festivals show their next upcoming date automatically; variable-date ones need a date."
                : blank(effectiveFestivalDate)
                  ? "Choose a date for " + festival + " to calculate the reminder."
                  : reminderValid
                    ? "7-day reminder to start your " + festival + " campaign: <b>" + reminder + "</b>."
                    : "The 7-day reminder for " + festival + " would be in the past — pick a later date."}
            </p>
            <div className="mk-actions">
              <button type="button" className="mk-mini" onClick={downloadIcs} disabled={!reminderValid}>Download calendar reminder (.ics)</button>
              <button
                type="button"
                className="mk-btn mk-btn-primary"
                onClick={() => { location.hash="marketing"; setProblem("festival"); setNote("Festival preselected in the pack tab — adjust the window and generate."); }}
              >
                Prefill campaign pack
              </button>
            </div>
            {note && <p className="mk-note mk-warn" aria-live="polite">{note}</p>}
          </>
        )}
      </div>
    </details>
  );
}
