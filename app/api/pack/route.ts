import { fallbackFetch } from "@/lib/textFallback";
import { NextResponse, type NextRequest } from "next/server";
import { getVerifiedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent";
const TIMEOUT_MS = 45000;

const RATE = { windowMs: 60000, max: 4 };
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const arr = (hits.get(userId) ?? []).filter((t) => now - t < RATE.windowMs);
  if (arr.length >= RATE.max) { hits.set(userId, arr); return true; }
  arr.push(now); hits.set(userId, arr);
  return false;
}

const PROBLEMS = ["slow_hours", "launch", "festival", "competitor", "reviews", "retention", "slots", "clearance"] as const;
const LANGS = ["English", "Hindi", "Punjabi", "Hinglish"] as const;
type Lang = (typeof LANGS)[number];

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function extractJson(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Safety gate: rejects any text containing monetary offers, giveaways, or
 * invented incentives — English plus Hindi and Punjabi equivalents.
 * Applied to every field of a generated pack or review reply.
 */
const UNSAFE_RE =
  /(\bfree\b|\bfreebie|\bcomplimentary\b|\bgift\b|\bgiveaway|\bdiscount\b|\bbuy\s+\w+.*\bget\b|\d+\s*%\s*off|\d+\s*%|\bloyalty\b|\brewards?\b|\bon the house\b|\bno charge\b|\bprize\b|\bcontest\b|₹|rs\.?\s*\d|\brs\b\s*\d|inr\s*\d|\bprice(?:d)?\s*(?:at|drop|cut)|मुफ़?्त|छूट|उपहार|मुआफ़?ी|गिफ़?्ट|ਮੁਫ਼ਤ|ਛੂਟ|ਤੋਹਫ਼ਾ|ਸੌਦਾ|ਮੁਫ਼ਤ)/i;

function isUnsafe(text: string): boolean {
  return UNSAFE_RE.test(text);
}

// ---- Localized local templates (no incentives, storytelling only) ----
type PackOut = {
  title: string; promotion: string; reelScript: string; shots: string[]; caption: string;
  story: string; whatsapp: string; googlePost: string; posterHeadline: string; postTime: string;
  checklist: string[]; trackingCode: string;
};

function templatePack(lang: Lang, problem: string, product: string, city: string, windowDays: number, trackingCode: string): PackOut {
  const place = city || "the neighbourhood";
  const T: Record<Lang, PackOut> = {
    English: {
      title: "[Template] " + product + ", a story worth sharing",
      promotion: "Invite people in with the story behind " + product + " — how it is made, who makes it, and why it matters to " + place + ". Storytelling only; nothing is given away and no prices change.",
      reelScript: "0-3s: a quiet close-up of " + product + ". 3-8s: hands preparing it, unhurried. 8-13s: a face enjoying the moment. 13-15s: your name and 'Come see us in " + place + "'.",
      shots: ["Close-up of " + product, "Hands at work", "A guest's genuine reaction", "End card: business name in " + place],
      caption: "Some things don't need a loud pitch — just a good story. " + product + " is one of them. #LocalStory #" + place.replace(/\s+/g, ""),
      story: "Share one behind-the-scenes frame of " + product + " being prepared, with a line about why you started.",
      whatsapp: "Hi! This fortnight we're sharing the story behind " + product + " — pop in and we'll tell you in person.",
      googlePost: "Every " + product + " has a story. Come by " + place + " and we'll share ours.",
      posterHeadline: "Every " + product + " has a story.",
      postTime: "Evening, 6–9 PM local",
      checklist: ["Film one 15s story clip", "Post at the suggested time", "Send the WhatsApp message", "Update your Google profile", "Note who responds", "Repeat next window"],
      trackingCode,
    },
    Hinglish: {
      title: "[Template] " + product + " — ek chhoti si kahani",
      promotion: "Log ko " + product + " ki kahani se bulayein — kaise banta hai, kaun banata hai, aur " + place + " ke liye iska kya matlab hai. Sirf storytelling; koi free item nahi, koi price change nahi.",
      reelScript: "0-3s: " + product + " ka close-up. 3-8s: haanth se taiyari, aaram se. 8-13s: mehmaan ki asli muskurahat. 13-15s: aapka naam + '" + place + " mein milte hain'.",
      shots: [product + " ka close-up", "Kaam karte haanth", "Mehmaan ki reaction", "End card: " + place + " ka business naam"],
      caption: "Har cheez ko shor nahi, kahani chahiye. " + product + " aisi hi hai. #LocalKahani",
      story: product + " banate hue ek behind-the-scenes frame aur ek line — aapne yeh kyun shuru kiya.",
      whatsapp: "Hi! Is hafte hum " + product + " ki kahani share kar rahe hain — aa jaiye, saamne sunaiyenge.",
      googlePost: "Har " + product + " ke peeche ek kahani hai. " + place + " mein aakar suniye.",
      posterHeadline: "Har " + product + " ki ek kahani hai.",
      postTime: "Shaam, 6–9 PM local",
      checklist: ["15s story clip banayein", "Suggested time par post karein", "WhatsApp bhejein", "Google profile update karein", "Jawab note karein", "Agli window mein repeat"],
      trackingCode,
    },
    Hindi: {
      title: "[Template] " + product + " — एक छोटी सी कहानी",
      promotion: "लोगों को " + product + " की कहानी से बुलाएँ — यह कैसे बनता है, कौन बनाता है, और " + place + " के लिए इसका क्या मतलब है। केवल कहानी; कोई मुफ़्त चीज़ नहीं, कोई कीमत नहीं बदलती।",
      reelScript: "0-3s: " + product + " का क्लोज़-अप। 3-8s: हाथों से तैयारी, बिना जल्दबाज़ी। 8-13s: मेहमान की सच्ची मुस्कान। 13-15s: आपका नाम + '" + place + " में मिलते हैं'।",
      shots: [product + " का क्लोज़-अप", "काम करते हाथ", "मेहमान की प्रतिक्रिया", "एंड कार्ड: " + place + " का बिज़नेस नाम"],
      caption: "हर चीज़ को शोर नहीं, कहानी चाहिए। " + product + " ऐसी ही है। #स्थानीयकहानी",
      story: product + " बनते हुए एक फ़्रेम और एक पंक्ति — आपने यह क्यों शुरू किया।",
      whatsapp: "नमस्ते! इस हफ़्ते हम " + product + " की कहानी साझा कर रहे हैं — आइए, सामने सुनाएँगे।",
      googlePost: "हर " + product + " के पीछे एक कहानी है। " + place + " में आकर सुनिए।",
      posterHeadline: "हर " + product + " की एक कहानी है।",
      postTime: "शाम, 6–9 PM स्थानीय",
      checklist: ["15s की कहानी क्लिप बनाएँ", "सुझाए समय पर पोस्ट करें", "WhatsApp भेजें", "Google प्रोफ़ाइल अपडेट करें", "जवाब नोट करें", "अगली विंडो में दोहराएँ"],
      trackingCode,
    },
    Punjabi: {
      title: "[Template] " + product + " — ਇੱਕ ਛੋਟੀ ਕਹਾਣੀ",
      promotion: "ਲੋਕਾਂ ਨੂੰ " + product + " ਦੀ ਕਹਾਣੀ ਨਾਲ ਬੁਲਾਓ — ਇਹ ਕਿਵੇਂ ਬਣਦਾ ਹੈ, ਕੌਣ ਬਣਾਉਂਦਾ ਹੈ, ਅਤੇ " + place + " ਲਈ ਇਸ ਦਾ ਕੀ ਮਤਲਬ ਹੈ। ਸਿਰਫ਼ ਕਹਾਣੀ; ਕੋਈ ਮੁਫ਼ਤ ਚੀਜ਼ ਨਹੀਂ, ਕੋਈ ਕੀਮਤ ਨਹੀਂ ਬਦਲਦੀ।",
      reelScript: "0-3s: " + product + " ਦਾ ਕਲੋਜ਼-ਅੱਪ। 3-8s: ਹੱਥਾਂ ਦੀ ਤਿਆਰੀ, ਬਿਨਾਂ ਜਲਦਬਾਜ਼ੀ। 8-13s: ਮਹਿਮਾਨ ਦੀ ਸੱਚੀ ਮੁਸਕਾਨ। 13-15s: ਤੁਹਾਡਾ ਨਾਮ + '" + place + " ਵਿੱਚ ਮਿਲਦੇ ਹਾਂ'।",
      shots: [product + " ਦਾ ਕਲੋਜ਼-ਅੱਪ", "ਕੰਮ ਕਰਦੇ ਹੱਥ", "ਮਹਿਮਾਨ ਦੀ ਪ੍ਰਤੀਕਿਰਿਆ", "ਐਂਡ ਕਾਰਡ: " + place + " ਦਾ ਕਾਰੋਬਾਰੀ ਨਾਮ"],
      caption: "ਹਰ ਚੀਜ਼ ਨੂੰ ਸ਼ੋਰ ਨਹੀਂ, ਕਹਾਣੀ ਚਾਹੀਦੀ ਹੈ। " + product + " ਅਜਿਹੀ ਹੀ ਹੈ। #ਸਥਾਨਿਕਕਹਾਣੀ",
      story: product + " ਬਣਦੇ ਹੋਏ ਇੱਕ ਫ਼ਰੇਮ ਅਤੇ ਇੱਕ ਲਾਈਨ — ਤੁਸੀਂ ਇਹ ਕਿਉਂ ਸ਼ੁਰੂ ਕੀਤਾ।",
      whatsapp: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਇਸ ਹਫ਼ਤੇ ਅਸੀਂ " + product + " ਦੀ ਕਹਾਣੀ ਸਾਂਝੀ ਕਰ ਰਹੇ ਹਾਂ — ਆਓ, ਸਾਹਮਣੇ ਸੁਣਾਵਾਂਗੇ।",
      googlePost: "ਹਰ " + product + " ਦੇ ਪਿੱਛੇ ਇੱਕ ਕਹਾਣੀ ਹੈ। " + place + " ਵਿੱਚ ਆ ਕੇ ਸੁਣੋ।",
      posterHeadline: "ਹਰ " + product + " ਦੀ ਇੱਕ ਕਹਾਣੀ ਹੈ।",
      postTime: "ਸ਼ਾਮ, 6–9 PM ਸਥਾਨਕ",
      checklist: ["15s ਕਹਾਣੀ ਕਲਿੱਪ ਬਣਾਓ", "ਸੁਝਾਏ ਸਮੇਂ ਤੇ ਪੋਸਟ ਕਰੋ", "WhatsApp ਭੇਜੋ", "Google ਪ੍ਰੋਫ਼ਾਈਲ ਅੱਪਡੇਟ ਕਰੋ", "ਜਵਾਬ ਨੋਟ ਕਰੋ", "ਅਗਲੀ ਵਿੰਡੋ ਵਿੱਚ ਦੁਹਰਾਓ"],
      trackingCode,
    },
  };
  void problem;
  void windowDays;
  return T[lang] ?? T.English;
}

function templateReviews(lang: Lang, name: string): { positive: string; negative: string; reviewRequest: string } {
  const T: Record<Lang, { positive: string; negative: string; reviewRequest: string }> = {
    English: {
      positive: "Thank you so much for taking the time to share this. We're glad your visit went well, and we'd love to welcome you back to " + name + " soon.",
      negative: "We're sorry your experience didn't go as it should have. We'd genuinely value the chance to hear more and do better — please reach out so we can make it right.",
      reviewRequest: "If you enjoyed your visit to " + name + ", a short honest review would mean a lot to our small team. Thank you!",
    },
    Hinglish: {
      positive: "Aapne time nikaal kar likha, iske liye dhanyavaad. " + name + " mein aapki phir se swagat hogi!",
      negative: "Hum maaf chahte hain ki aapka experience theek nahi raha. Hum aapse sunna chahenge — please humein reach out karein.",
      reviewRequest: "Agar aapko " + name + " mein achha laga, toh ek chhota sa honest review humari chhoti team ke liye bahut matlab rakhta hai. Shukriya!",
    },
    Hindi: {
      positive: "समय निकालकर लिखने के लिए बहुत धन्यवाद। हमें खुशी है कि आपकी यात्रा अच्छी रही — " + name + " में फिर से स्वागत है!",
      negative: "हमें खेद है कि आपका अनुभव ठीक नहीं रहा। हम आपसे सुनना चाहेंगे — कृपया हमें संपर्क करें ताकि हम इसे ठीक कर सकें।",
      reviewRequest: "अगर आपको " + name + " में अच्छा लगा, तो एक छोटी ईमानदार समीक्षा हमारी छोटी टीम के लिए बहुत मायने रखती है। धन्यवाद!",
    },
    Punjabi: {
      positive: "ਸਮਾਂ ਕੱਢ ਕੇ ਲਿਖਣ ਲਈ ਬਹੁਤ ਧੰਨਵਾਦ। ਤੁਹਾਡੀ ਫੇਰ " + name + " ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ!",
      negative: "ਅਸੀਂ ਮਾਫ਼ੀ ਚਾਹੁੰਦੇ ਹਾਂ ਕਿ ਤੁਹਾਡਾ ਤਜਰਬਾ ਠੀਕ ਨਹੀਂ ਰਿਹਾ। ਅਸੀਂ ਤੁਹਾਡੀ ਗੱਲ ਸੁਣਨਾ ਚਾਹੁੰਦੇ ਹਾਂ — ਕਿਰਪਾ ਕਰਕੇ ਸੰਪਰਕ ਕਰੋ।",
      reviewRequest: "ਜੇ " + name + " ਵਿੱਚ ਤੁਹਾਨੂੰ ਚੰਗਾ ਲੱਗਾ, ਤਾਂ ਇੱਕ ਛੋਟੀ ਇਮਾਨਦਾਰ ਸਮੀਖਿਆ ਸਾਡੀ ਛੋਟੀ ਟੀਮ ਲਈ ਬਹੁਤ ਮਾਅਨੇ ਰੱਖਦੀ ਹੈ। ਧੰਨਵਾਦ!",
    },
  };
  return T[lang] ?? T.English;
}

export async function POST(request: NextRequest) {
  const demo = request.headers.get("x-lift-demo")==="1" ? await (await import("@/lib/demo/quota")).visitor(request,"campaign") : null
  if(demo instanceof Response)return demo
  const user = demo ?? await getVerifiedUser();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (rateLimited(user.id)) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }

  const apiKey = process.env.GEMINI_API_KEY ?? "";

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const kind = b.kind === "reviews" ? "reviews" : "pack";
  const problem = (PROBLEMS as readonly string[]).includes(str(b.problem, 20))
    ? (str(b.problem, 20) as (typeof PROBLEMS)[number])
    : null;
  const goal = str(b.goal, 160);
  const windowDays = Math.min(Math.max(typeof b.windowDays === "number" ? Math.floor(b.windowDays) : 7, 1), 30);
  const product = str(b.product, 120);
  const language = (LANGS as readonly string[]).includes(str(b.language, 12))
    ? (str(b.language, 12) as Lang)
    : "English";
  const name = str(b.name, 80) || "A local business";
  const city = str(b.city, 60);
  // Occasion is only sent when the problem is festival-related.
  const occasion = problem === "festival" ? str(b.occasion, 60) : "";
  const occasionDate = problem === "festival" ? str(b.occasionDate, 10) : "";

  if (kind === "pack" && !problem) {
    return NextResponse.json({ error: "Choose a business problem first." }, { status: 400 });
  }
  if (!product) {
    return NextResponse.json({ error: "Choose a product to feature." }, { status: 400 });
  }

  // Unique tracking code (server-generated, no PII). TS18047 guard: problem may be null.
  const trackingCode =
    "LL-" + (problem ?? "pack").toUpperCase().slice(0, 4) + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();

  // Missing key is NOT an error for the owner: serve the labelled local template.
  if (!apiKey && !process.env.GROQ_API_KEY && !process.env.MISTRAL_API_KEY) {
    if (kind === "reviews") {
      return NextResponse.json({ kind, ...templateReviews(language, name), template: true });
    }
    return NextResponse.json({
      kind,
      ...templatePack(language, problem ?? "pack", product, city, windowDays, trackingCode),
      template: true,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let system: string;
    let userPrompt: string;
    let schema: Record<string, unknown>;

    if (kind === "reviews") {
      system =
        "You write polite, honest review replies for a small local business in " +
        (city || "India") + ". Reply language: " + language + ". " +
        "Never invent facts, names, order details, refunds, offers, free gifts, contests, policies, or services that were not mentioned.";
      userPrompt = [
        "Business: " + name + (city ? " in " + city : "") + ".",
        "Write: a polite reply to a POSITIVE review (max 60 words), a polite reply to a NEGATIVE review that acknowledges and invites them back without admitting invented facts (max 80 words),",
        "and a short honest review REQUEST message to send customers (max 50 words, never offers incentives for reviews).",
        'JSON only: {"positive":string,"negative":string,"reviewRequest":string}',
      ].join(" ");
      schema = {
        type: "OBJECT",
        required: ["positive", "negative", "reviewRequest"],
        properties: {
          positive: { type: "STRING" },
          negative: { type: "STRING" },
          reviewRequest: { type: "STRING" },
        },
      };
    } else {
      system =
        "You build a practical STORYTELLING-ONLY marketing campaign pack for a small local business in " +
        (city || "India") + ". Language: " + language +
        ". Absolutely NO monetary offers, giveaways, discounts, free items, gifts, buy-one-get-one deals, percentage offers, loyalty rewards, contests, or invented prices — promotion must be pure story, atmosphere, and invitation. " +
        "Never invent fake demand, fake reviews, invented services, or business policies you were not told about.";
      userPrompt = [
        "Business: " + name + (city ? " in " + city : "") + ".",
        "Problem to solve: " + problem + ". Goal: " + (goal || "bring in more customers") + ".",
        "Featured product: " + product + ". Campaign window: " + windowDays + " days starting today.",
        occasion ? "Occasion: " + occasion + (occasionDate ? " on " + occasionDate : "") + "." : "",
        "Deliver one cohesive STORYTELLING campaign: a short title, a no-offer promotion idea built purely on story and invitation (no giveaways, no free items, no price changes), a 15-second reel script with a numbered shot list,",
        "a social caption (max 5 hashtags), a story idea, a WhatsApp broadcast message, a Google Business post, a poster headline,",
        "a suggested posting time of day, and a short practical checklist (max 6 items).",
        'JSON only: {"title":string,"promotion":string,"reelScript":string,"shots":[string],"caption":string,"story":string,"whatsapp":string,"googlePost":string,"posterHeadline":string,"postTime":string,"checklist":[string]}',
      ].filter(Boolean).join(" ");
      schema = {
        type: "OBJECT",
        required: ["title", "promotion", "reelScript", "shots", "caption", "story", "whatsapp", "googlePost", "posterHeadline", "postTime", "checklist"],
        properties: {
          title: { type: "STRING" },
          promotion: { type: "STRING" },
          reelScript: { type: "STRING" },
          shots: { type: "ARRAY", items: { type: "STRING" } },
          caption: { type: "STRING" },
          story: { type: "STRING" },
          whatsapp: { type: "STRING" },
          googlePost: { type: "STRING" },
          posterHeadline: { type: "STRING" },
          postTime: { type: "STRING" },
          checklist: { type: "ARRAY", items: { type: "STRING" } },
        },
      };
    }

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
          maxOutputTokens: 1600,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
      }),
    });
    if (!res.ok) {
      // Provider quota/error: serve the labelled local template instead.
      if (kind === "reviews") {
        return NextResponse.json({ kind, ...templateReviews(language, name), template: true });
      }
      return NextResponse.json({
        kind,
        ...templatePack(language, problem ?? "pack", product, city, windowDays, trackingCode),
        template: true,
      });
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: unknown }[] } }[];
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part.text === "string" ? part.text : ""))
        .join("") ?? "";
    const parsed = extractJson(text);

    if (!parsed) {
      if (kind === "reviews") {
        return NextResponse.json({ kind, ...templateReviews(language, name), template: true });
      }
      return NextResponse.json({
        kind,
        ...templatePack(language, problem ?? "pack", product, city, windowDays, trackingCode),
        template: true,
      });
    }

    if (kind === "reviews") {
      const positive = str(parsed.positive, 600);
      const negative = str(parsed.negative, 800);
      const reviewRequest = str(parsed.reviewRequest, 500);
      // Reject the whole AI result if any field contains invented incentives.
      if (
        !positive || !negative || !reviewRequest ||
        isUnsafe(positive) || isUnsafe(negative) || isUnsafe(reviewRequest)
      ) {
        return NextResponse.json({ kind, ...templateReviews(language, name), template: true });
      }
      return NextResponse.json({ kind, positive, negative, reviewRequest });
    }

    const title = str(parsed.title, 160);
    const promotion = str(parsed.promotion, 600);
    const reelScript = str(parsed.reelScript, 1200);
    const caption = str(parsed.caption, 600);
    const story = str(parsed.story, 500);
    const whatsapp = str(parsed.whatsapp, 700);
    const googlePost = str(parsed.googlePost, 700);
    const posterHeadline = str(parsed.posterHeadline, 120);
    const postTime = str(parsed.postTime, 60);
    const checklist: string[] = [];
    if (Array.isArray(parsed.checklist)) {
      for (const c of parsed.checklist.slice(0, 8)) {
        const s = str(c, 200);
        if (s) checklist.push(s);
      }
    }
    const shots: string[] = [];
    if (Array.isArray(parsed.shots)) {
      for (const c of parsed.shots.slice(0, 10)) {
        const s = str(c, 200);
        if (s) shots.push(s);
      }
    }

    // Safety gate: ANY unsafe field rejects the ENTIRE generated pack — the
    // labelled local template is returned instead. No partial fixes.
    const allStrings = [title, promotion, reelScript, caption, story, whatsapp, googlePost, posterHeadline, postTime, ...checklist, ...shots];
    if (
      !title || !promotion || !reelScript || !caption ||
      allStrings.some((s) => isUnsafe(s))
    ) {
      return NextResponse.json({
        kind,
        ...templatePack(language, problem ?? "pack", product, city, windowDays, trackingCode),
        template: true,
      });
    }

    return NextResponse.json({
      kind,
      title,
      promotion,
      reelScript,
      shots,
      caption,
      story,
      whatsapp,
      googlePost,
      posterHeadline,
      postTime,
      checklist,
      trackingCode,
    });
  } catch {
    // Timeout or network failure: labelled local template, never an error page.
    if (kind === "reviews") {
      return NextResponse.json({ kind, ...templateReviews(language, name), template: true });
    }
    return NextResponse.json({
      kind,
      ...templatePack(language, problem ?? "pack", product, city, windowDays, trackingCode),
      template: true,
    });
  } finally {
    clearTimeout(timer);
  }
}
