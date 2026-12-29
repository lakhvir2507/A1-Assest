/**
 * Provider fallback chain for Gemini-generateContent text routes.
 * Order: Groq (openai/gpt-oss-120b) → Gemini (gemini-2.5-flash) → Mistral
 * (mistral-small-latest). Returns a Gemini-compatible shape
 * { candidates:[{content:{parts:[{text:"<json>"}]}}] } or a 503 Response so
 * routes keep their local fallbacks. Original headers are never forwarded.
 */
const TIMEOUT_MS = 9000;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
const GEMINI_TEXT_MODEL = "gemini-2.5-flash";
const GEMINI_TEXT_URL = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_TEXT_MODEL + ":generateContent";
const GROQ_MODEL = "openai/gpt-oss-120b";
const MISTRAL_MODEL = "mistral-small-latest";

type AcceptOutput = (value: unknown) => boolean;
type JsonRecord = Record<string, unknown>;
type GeminiShaped = { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };

/** Recursive validator: required object properties, item arrays, basic types. */
function matches(value: unknown, schema: unknown): boolean {
  if (!schema || typeof schema !== "object") return true;
  const s = schema as JsonRecord;
  const type = typeof s.type === "string" ? s.type.toUpperCase() : "";
  if (type === "OBJECT") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const req = Array.isArray(s.required) ? s.required : [];
    const props = (s.properties ?? {}) as JsonRecord;
    for (const key of req) {
      if (typeof key !== "string") continue;
      if (!(key in (value as JsonRecord))) return false;
      if (!matches((value as JsonRecord)[key], props[key])) return false;
    }
    return true;
  }
  if (type === "ARRAY") {
    if (!Array.isArray(value)) return false;
    return value.every((item) => matches(item, s.items));
  }
  if (type === "STRING") return typeof value === "string";
  if (type === "INTEGER" || type === "NUMBER") {
    return typeof value === "number" && (type === "NUMBER" || Number.isInteger(value));
  }
  if (type === "BOOLEAN") return typeof value === "boolean";
  return true;
}

function extractJson(raw: string): unknown {
  const a = raw.indexOf("{"), o = raw.indexOf("["), start = o !== -1 && (o < a || a === -1) ? o : a;
  const e = raw.lastIndexOf("}");
  if (start === -1 || e <= start) return null;
  try { return JSON.parse(raw.slice(start, e + 1)); } catch { return null; }
}

function parseBody(init?: RequestInit): { system?: string; user: string; schema?: unknown } {
  const out: { system?: string; user: string; schema?: unknown } = { user: "" };
  try {
    const raw = typeof init?.body === "string" ? init.body : "";
    if (!raw) return out;
    const body = JSON.parse(raw) as JsonRecord;
    const sys = body.systemInstruction as { parts?: Array<{ text?: string }> } | undefined;
    const sysText = Array.isArray(sys?.parts)
      ? sys!.parts!.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("\n").trim() : "";
    if (sysText) out.system = sysText;
    const contents = body.contents as Array<{ role?: unknown; parts?: Array<{ text?: string }> }> | undefined;
    if (Array.isArray(contents)) {
      for (let i = contents.length - 1; i >= 0; i--) {
        const c = contents[i];
        const t = Array.isArray(c?.parts)
          ? c.parts.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("\n").trim() : "";
        if (t) { out.user = t; break; }
      }
    }
    const gen = body.generationConfig as { responseSchema?: unknown } | undefined;
    if (gen?.responseSchema && typeof gen.responseSchema === "object") out.schema = gen.responseSchema;
  } catch { /* treat as empty */ }
  return out;
}

function withTimeout(signal: AbortSignal | undefined) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return { signal: ctrl.signal, clear: () => { clearTimeout(timer); if (signal) signal.removeEventListener("abort", onAbort); } };
}

function shaped(text: string): Response {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } });
}

function schemaLine(schema: unknown, wrapArray: boolean): string {
  if (!schema || typeof schema !== "object") return "Respond with a single valid JSON object.";
  if (wrapArray) {
    const items = (schema as JsonRecord).items;
    return 'Respond with ONE valid JSON object of the shape {"items":[ ... ]} where every element of "items" matches this schema: ' + JSON.stringify(items);
  }
  return "Respond with ONE valid JSON object matching this schema exactly (JSON, no markdown): " + JSON.stringify(schema);
}

async function chatProvider(url: string, key: string, model: string, system: string, user: string,
  extra: JsonRecord, signal: AbortSignal | undefined, schema: unknown, wrapArray: boolean, accept?: AcceptOutput): Promise<Response | null> {
  const t = withTimeout(signal);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      cache: "no-store",
      signal: t.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_object" }, ...extra,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as JsonRecord | null;
    const choices = json?.choices;
    if (!Array.isArray(choices) || choices.length === 0) return null;
    const content = ((choices[0] as JsonRecord | undefined)?.message as JsonRecord | undefined)?.content;
    if (typeof content !== "string" || !content.trim()) return null;
    let parsed = extractJson(content);
    if (wrapArray && parsed && typeof parsed === "object" && !Array.isArray(parsed) && "items" in (parsed as JsonRecord)) {
      parsed = (parsed as JsonRecord).items; // unwrap the {"items":[...]} wrapper
    }
    if (parsed === null || !matches(parsed, schema) || (accept && !accept(parsed))) return null;
    return shaped(JSON.stringify(parsed));
  } catch { return null; } finally { t.clear(); }
}

async function geminiOriginal(url: string, key: string, init?: RequestInit, signal?: AbortSignal, accept?: AcceptOutput): Promise<Response | null> {
  const t = withTimeout(signal);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: typeof init?.body === "string" ? init.body : "",
      cache: "no-store", signal: t.signal,
    });
    if (!res.ok) return null;
    const j = (await res.json().catch(() => null)) as GeminiShaped | null;
    const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p) => p?.text ?? "").join("");
    if (!text.trim()) return null;
try {
  const parsed = JSON.parse(text) as unknown;
  const { schema } = parseBody(init);
  if (!matches(parsed, schema) || (accept && !accept(parsed))) return null;
} catch { return null; }
return shaped(text);
  } catch { return null; } finally { t.clear(); }
}

export async function fallbackFetch(url: string, init?: RequestInit, accept?: AcceptOutput): Promise<Response> {
  const signal = init?.signal ?? undefined;
  const { system: origSystem, user, schema } = parseBody(init);
  if (!user) return new Response(JSON.stringify({ error: "Bad request body." }), { status: 503 });

  const isRootArray = !!schema && typeof schema === "object" &&
    (schema as JsonRecord).type === "ARRAY";
  const line = schemaLine(schema, isRootArray);
  const system = [origSystem, line].filter(Boolean).join("\n\n");

  const groq = process.env.GROQ_API_KEY;
  if (groq) {
    const res = await chatProvider(GROQ_URL, groq, GROQ_MODEL, system, user,
      { reasoning_effort: "low", max_tokens: 4000 }, signal, schema, isRootArray, accept);
    if (res) return res;
  }
  const gemini = process.env.GEMINI_API_KEY;
  if (gemini) {
    const res = await geminiOriginal(GEMINI_TEXT_URL, gemini, init, signal, accept);
    if (res) return res;
  }
  const mistral = process.env.MISTRAL_API_KEY;
  if (mistral) {
    const res = await chatProvider(MISTRAL_URL, mistral, MISTRAL_MODEL, system, user,
      { max_tokens: 4000 }, signal, schema, isRootArray, accept);
    if (res) return res;
  }
  return new Response(JSON.stringify({ error: "Text generation is unavailable." }),
    { status: 503, headers: { "Content-Type": "application/json" } });
}

const CAMPAIGN_KEYS = ["recommendation", "headline", "caption"] as const;
const CAMPAIGN_SCHEMA: JsonRecord = {
  type: "OBJECT", required: [...CAMPAIGN_KEYS],
  properties: {
    recommendation: { type: "STRING" }, headline: { type: "STRING" }, caption: { type: "STRING" },
  },
};

export async function fallbackCampaign(system: string, userPrompt: string, withCta=false, accept?: AcceptOutput): Promise<{ response: string } | null> {
  const schema = withCta ? {
    type:"OBJECT", required:[...CAMPAIGN_KEYS,"cta"],
    properties:{...CAMPAIGN_SCHEMA.properties as JsonRecord,cta:{type:"STRING"}},
  } : CAMPAIGN_SCHEMA;
  const init: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.8, maxOutputTokens: 800, responseMimeType: "application/json", responseSchema: schema },
    }),
    cache: "no-store",
  };
  const res = await fallbackFetch(GEMINI_TEXT_URL, init, accept);
  if (!res.ok) return null;
  const j = (await res.json().catch(() => null)) as GeminiShaped | null;
  const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p) => p?.text ?? "").join("");
  const parsed = extractJson(text);
  if (parsed === null || !matches(parsed, schema)) return null;
  return { response: JSON.stringify(parsed) };
}
