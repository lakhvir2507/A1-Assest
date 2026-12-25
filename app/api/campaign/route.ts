import { fallbackCampaign } from "@/lib/textFallback";
import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedUser } from "@/lib/supabase/server";
import { getBusinessRow } from "@/lib/business/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEXT_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const TIMEOUT_MS = 45000;

const RATE = { windowMs: 60000, max: 6 };
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const arr = (hits.get(userId) ?? []).filter((t) => now - t < RATE.windowMs);
  if (arr.length >= RATE.max) {
    hits.set(userId, arr);
    return true;
  }
  arr.push(now);
  hits.set(userId, arr);
  return false;
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** Extract a JSON object from raw text, from first { to last }. */
function extractJson(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function runModel(model: string, payload: unknown): Promise<Record<string, unknown> | null> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(
      "https://api.cloudflare.com/client/v4/accounts/" + accountId + "/ai/run/" + model,
      {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    // Cloudflare wrapper: { success, result: {...} } — unwrap exactly once.
    if (json && typeof json === "object" && "result" in json) {
      const result = json.result;
      if (result && typeof result === "object" && !Array.isArray(result)) {
        return result as Record<string, unknown>;
      }
      return null;
    }
    return json;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Safely pull the generated text from either response shape:
 *  - legacy/simple: result.response
 *  - chat-completions style: result.choices[0].message.content
 */
function extractText(result: Record<string, unknown> | null): string {
  if (!result) return "";
  if (typeof result.response === "string") return result.response;

  const choices = result.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0];
    if (first && typeof first === "object" && !Array.isArray(first)) {
      const message = (first as Record<string, unknown>).message;
      if (message && typeof message === "object" && !Array.isArray(message)) {
        const content = (message as Record<string, unknown>).content;
        if (typeof content === "string") return content;
      }
    }
  }
  return "";
}

export async function POST(request: NextRequest) {
  const demo = request.headers.get("x-lift-demo")==="1" ? await (await import("@/lib/demo/quota")).visitor(request,"campaign") : null
  if(demo instanceof Response)return demo
  const user = demo ?? await getVerifiedUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (rateLimited(user.id)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const business = demo?.business ?? await getBusinessRow();
  if (!business || !business.onboarding_completed) {
    return NextResponse.json({ error: "Complete your business profile first." }, { status: 403 });
  }

  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
    return NextResponse.json({ error: "AI features are not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;

  // ---- Image generation ----
  if (b.kind === "image") {
    const product = str(b.product, 80);
    if (!product) {
      return NextResponse.json({ error: "A short product name is required." }, { status: 400 });
    }
    const category = str(business.category, 60);
    const prompt = [
      "Premium realistic product photograph, no people, no text, no logos, no watermarks.",
      "Subject: " + product + (category ? " (" + category + ")" : "") + ".",
      "Product placed in the lower-middle of the frame.",
      "Dark moody background with generous negative space at the top.",
      "Soft studio lighting, shallow depth of field, high detail, professional commercial style.",
    ].join(" ");

    const result = await runModel(IMAGE_MODEL, { prompt, steps: 4 });
    const image = result && typeof result.image === "string" ? result.image : undefined;
    if (typeof image !== "string" || !image.startsWith("/9j/") || image.length < 100) {
      return NextResponse.json({ error: "Image generation is unavailable right now." }, { status: 502 });
    }
    return NextResponse.json({ image });
  }

  // ---- Marketing recommendation ----
  const product = str(b.product, 120);
  const channel = str(b.channel, 40);
  const date = str(b.date, 10);
  const headline = str(b.headline, 160);
  const caption = str(b.caption, 600);
  const audience = str(b.audience, 120);
  const cta = str(b.cta, 80);
  if (!headline || !caption) {
    return NextResponse.json({ error: "Headline and caption are required." }, { status: 400 });
  }

  const system = [
    "You are a local-marketing advisor for small Indian businesses.",
    "Business: " + business.business_name + (business.city ? " in " + business.city : "") + ".",
    business.goal ? "Goal: " + business.goal + "." : "",
    business.tone ? "Tone: " + business.tone + "." : "",
    business.language ? "Language: " + business.language + "." : "",
    "Use ONLY facts present in the draft. Never invent discounts, offers, prices, dates, or claims.",
    'Return strict JSON with exactly these keys: {"recommendation": string, "headline": string, "caption": string}.',
    "recommendation: one concrete tactic for reaching the target audience on the target day, plus how to measure it. Max 60 words.",
    "headline: max 90 chars. caption: max 500 chars, matching the draft's language.",
  ]
    .filter(Boolean)
    .join(" ");

  const userPrompt = [
    "Product: " + (product || "(none given)"),
    "Channel: " + (channel || "(none given)"),
    "Campaign date: " + (date || "(none given)"),
    "Audience: " + (audience || "(none given)"),
    "Call to action: " + (cta || "(none given)"),
    "Current headline: " + headline,
    "Current caption: " + caption,
  ].join("\n");

  const result = (await fallbackCampaign(system, userPrompt)) ?? await runModel(TEXT_MODEL, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 500,
  });

  const content = extractText(result);
  if (!content.trim()) {
    return NextResponse.json({ error: "AI service is unavailable right now." }, { status: 502 });
  }

  const parsed = extractJson(content);
  if (!parsed) {
    return NextResponse.json({ error: "AI returned an unreadable response." }, { status: 502 });
  }

  const recommendation = str(parsed.recommendation, 600);
  const outHeadline = str(parsed.headline, 160);
  const outCaption = str(parsed.caption, 600);
  if (!recommendation || !outHeadline || !outCaption) {
    return NextResponse.json({ error: "AI response was incomplete." }, { status: 502 });
  }

  return NextResponse.json({ recommendation, headline: outHeadline, caption: outCaption });
}
