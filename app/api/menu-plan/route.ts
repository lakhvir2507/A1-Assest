import { fallbackFetch } from "@/lib/textFallback";
import { NextResponse } from "next/server";
import { getVerifiedUser, createClient } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent";
const TIMEOUT_MS = 30000;

const RATE = { windowMs: 60000, max: 4 };
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const arr = (hits.get(userId) ?? []).filter((t) => now - t < RATE.windowMs);
  if (arr.length >= RATE.max) { hits.set(userId, arr); return true; }
  arr.push(now); hits.set(userId, arr);
  return false;
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function weekdayIndex(iso: string): number {
  return new Date(iso + "T00:00:00Z").getUTCDay();
}

export async function POST(request:Request) {
  const demo = request.headers.get("x-lift-demo")==="1" ? await (await import("@/lib/demo/quota")).visitor(request,"campaign") : null
  if(demo instanceof Response)return demo
  const user = demo ?? await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (rateLimited(user.id)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const business = demo?.business ?? await getBusinessRow();
  if (!business || !business.onboarding_completed) {
    return NextResponse.json({ error: "Complete your business profile first." }, { status: 403 });
  }

  const products = Array.isArray(business.products) ? business.products : [];
  if (products.length === 0) {
    return NextResponse.json({ error: "Add products to your business profile first." }, { status: 400 });
  }
  const channels = Array.isArray(business.channels)
    ? business.channels.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    : [];
  if (channels.length === 0) {
    return NextResponse.json({ error: "Add at least one marketing channel first." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (!apiKey && !process.env.GROQ_API_KEY && !process.env.MISTRAL_API_KEY) return NextResponse.json({ error: "AI features are not configured." }, { status: 503 });

  // Today in India time.
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());

  const closed = new Set((business.closed_weekdays ?? []).map((d) => String(d).toLowerCase()));

  // Next 7 open dates from today (inclusive), skipping closed weekdays.
  const openDates: string[] = [];
  for (let i = 0; i < 10 && openDates.length < 7; i++) {
    const d = addDays(today, i);
    if (!closed.has(WEEKDAYS[weekdayIndex(d)].toLowerCase())) openDates.push(d);
  }
  if (openDates.length < 3) {
    return NextResponse.json({ error: "Not enough open days in the next week to plan." }, { status: 400 });
  }

  // Weak weekday: lowest average revenue, unique minimum, 2+ samples, >=2 comparable.
  let weakWeekday: string | null = null;
  try {
    if(demo)weakWeekday="Tuesday";else {
    const supabase = await createClient();
    const minDay = addDays(today, -89);
    const { data, error } = await supabase
      .from("daily_metrics")
      .select("day,revenue_paise")
      .eq("owner_id", user.id)
      .gte("day", minDay)
      .lte("day", today);
    if (!error && data && data.length > 0) {
      const buckets = new Map<number, { total: number; n: number }>();
      for (const r of data as { day: string; revenue_paise: number }[]) {
        const wd = weekdayIndex(r.day);
        if (closed.has(WEEKDAYS[wd].toLowerCase())) continue;
        const b = buckets.get(wd) ?? { total: 0, n: 0 };
        b.total += r.revenue_paise; b.n += 1;
        buckets.set(wd, b);
      }
      const comparable = [...buckets.entries()].filter(([, b]) => b.n >= 2);
      if (comparable.length >= 2) {
        const avgs = comparable.map(([wd, b]) => ({ wd, avg: b.total / b.n }));
        const min = Math.min(...avgs.map((a) => a.avg));
        const atMin = avgs.filter((a) => a.avg === min);
        if (atMin.length === 1) weakWeekday = WEEKDAYS[atMin[0].wd];
      }
    }
    }
  } catch {
    // Metrics unavailable — proceed without a weak-day hint.
  }

  // Pick 3 distinct target dates: weak day first if it appears in openDates, then spaced.
  const targetDates: string[] = [];
  if (weakWeekday) {
    const weakDate = openDates.find((d) => WEEKDAYS[weekdayIndex(d)] === weakWeekday);
    if (weakDate) targetDates.push(weakDate);
  }
  for (const d of openDates) {
    if (targetDates.length >= 3) break;
    if (targetDates.includes(d)) continue;
    const tooClose = targetDates.some((t) => Math.abs(weekdayIndex(t) - weekdayIndex(d)) < 2 && Math.abs((new Date(t).getTime() - new Date(d).getTime()) / 86400000) < 3);
    if (!tooClose || targetDates.length === 0) targetDates.push(d);
  }
  for (const d of openDates) {
    if (targetDates.length >= 3) break;
    if (!targetDates.includes(d)) targetDates.push(d);
  }

  const menuList = products.map((pr, i) => String(i) + ": " + str(pr.name, 80)).join("; ");
  const system =
    "You plan marketing campaigns for a small local business. Suggest 3 DISTINCT trend-inspired campaign concepts, each featuring a DIFFERENT product from the provided menu. " +
    "Use ONLY products from the menu. Never invent offers, discounts, prices, bestsellers, or claims about current trends. " +
    "Keep captions specific, local, and warm. Respond strictly as a JSON array of 3 objects with keys: " +
    "productIndex (integer, zero-based index into the menu), headline (string), caption (string), cta (string), audience (string), reason (string, why this date/day, max 40 words).";

  const userPrompt = [
    "Business: " + business.business_name + (business.city ? " in " + business.city : ""),
    business.category ? "Category: " + business.category : "",
    business.goal ? "Goal: " + business.goal : "",
    business.tone ? "Tone: " + business.tone : "",
    business.language ? "Language: " + business.language : "",
    business.audience ? "Typical audience: " + business.audience : "",
    "Channels available: " + channels.join(", "),
    "Closed weekdays: " + ([...closed].join(", ") || "none"),
    weakWeekday ? "Weakest revenue weekday (prioritise it): " + weakWeekday : "",
    "Menu (index: name): " + menuList,
    "Target dates (assign each concept one of these): " + targetDates.join(", "),
  ].filter(Boolean).join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let ideas: { product: string; channel: string; date: string; headline: string; caption: string; cta: string; audience: string; reason: string }[] = [];
  try {
    const res = await fallbackFetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      cache: "no-store",
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 1200,
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              required: ["productIndex", "headline", "caption", "cta", "audience", "reason"],
              properties: {
                productIndex: { type: "INTEGER" },
                headline: { type: "STRING" },
                caption: { type: "STRING" },
                cta: { type: "STRING" },
                audience: { type: "STRING" },
                reason: { type: "STRING" },
              },
            },
          },
        },
      }),
    });
    if (res.status === 429) {
      return NextResponse.json({ error: "AI quota reached — try again in a minute." }, { status: 429 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: "AI service is unavailable right now." }, { status: 502 });
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: unknown }[] } }[];
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part.text === "string" ? part.text : ""))
        .join("") ?? "";
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { raw = null; }
    if (!Array.isArray(raw)) {
      return NextResponse.json({ error: "AI returned an unreadable plan." }, { status: 502 });
    }
    for (const item of raw.slice(0, 3)) {
      const o = (item ?? {}) as Record<string, unknown>;
      const idx = typeof o.productIndex === "number" ? Math.floor(o.productIndex) : -1;
      const product = idx >= 0 && idx < products.length ? str(products[idx].name, 80) : "";
      const headline = str(o.headline, 160);
      const caption = str(o.caption, 600);
      const cta = str(o.cta, 80);
      const audience = str(o.audience, 120);
      const reason = str(o.reason, 400);
      if (!product || !headline || !caption || !cta) continue;
      ideas.push({
        product,
        channel: channels[ideas.length % channels.length],
        date: targetDates[ideas.length] ?? targetDates[0],
        headline,
        caption,
        cta,
        audience: audience || business.audience || "Local customers",
        reason,
      });
    }
  } catch {
    return NextResponse.json({ error: "AI request timed out. Please try again." }, { status: 504 });
  } finally {
    clearTimeout(timer);
  }

  if (ideas.length === 0) {
    return NextResponse.json({ error: "AI did not produce usable ideas. Try again." }, { status: 502 });
  }

  return NextResponse.json({ ideas });
}
