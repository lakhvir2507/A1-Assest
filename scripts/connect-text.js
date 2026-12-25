/**
 * One-time integration script: wires routes to lib/textFallback.
 * CommonJS, fs only. No env reads, no shell commands, no import anchors —
 * imports are PREPENDED. All anchors are checked before ANY file is written.
 * Run with: node scripts/connect-text.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function readIfExists(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return null;
  return { p, text: fs.readFileSync(p, "utf8") };
}

/** Count occurrences of a literal substring. */
function countOf(text, needle) {
  return text.split(needle).length - 1;
}

/* ------------------------- patch definitions ------------------------- */

const PACK_IMPORT = 'import { fallbackFetch } from "@/lib/textFallback";\n';

const PACK_PATCHES = [
  {
    label: "pack key guard",
    needle: "if (!apiKey)",
    replacement: "if (!apiKey && !process.env.GROQ_API_KEY && !process.env.MISTRAL_API_KEY)",
  },
  {
    label: "pack apiKey coercion",
    needle: "const apiKey = process.env.GEMINI_API_KEY;",
    replacement: 'const apiKey = process.env.GEMINI_API_KEY ?? "";',
  },
  {
    label: "pack fetch",
    needle: "await fetch(GEMINI_URL,",
    replacement: "await fallbackFetch(GEMINI_URL,",
  },
];

const MENU_PLAN_IMPORT = 'import { fallbackFetch } from "@/lib/textFallback";\n';

const MENU_PLAN_PATCHES = [
  {
    label: "menu-plan key guard",
    needle: "if (!apiKey)",
    replacement: "if (!apiKey && !process.env.GROQ_API_KEY && !process.env.MISTRAL_API_KEY)",
  },
  {
    label: "menu-plan apiKey coercion",
    needle: "const apiKey = process.env.GEMINI_API_KEY;",
    replacement: 'const apiKey = process.env.GEMINI_API_KEY ?? "";',
  },
  {
    label: "menu-plan fetch",
    needle: "await fetch(GEMINI_URL,",
    replacement: "await fallbackFetch(GEMINI_URL,",
  },
];

const TRENDS_IMPORT = 'import { fallbackFetch } from "@/lib/textFallback";\n';

const TRENDS_PATCHES = [
  {
    label: "trends second-call fetch",
    needle: "const res2 = await fetch(GEMINI_URL,",
    replacement: "const res2 = await fallbackFetch(GEMINI_URL,",
  },
];

const CAMPAIGN_IMPORT = 'import { fallbackCampaign } from "@/lib/textFallback";\n';

const CAMPAIGN_PATCHES = [
  {
    label: "campaign model call",
    needle: "const result = await runModel(TEXT_MODEL,",
    replacement: "const result = (await fallbackCampaign(system, userPrompt)) ?? await runModel(TEXT_MODEL,",
  },
];

/* ------------------------ validation pass (dry run) ------------------------ */

const TARGETS = [
  { rel: "app/api/pack/route.ts", importLine: PACK_IMPORT, patches: PACK_PATCHES },
  { rel: "app/api/menu-plan/route.ts", importLine: MENU_PLAN_IMPORT, patches: MENU_PLAN_PATCHES },
  { rel: "app/api/trends/route.ts", importLine: TRENDS_IMPORT, patches: TRENDS_PATCHES },
  { rel: "app/api/campaign/route.ts", importLine: CAMPAIGN_IMPORT, patches: CAMPAIGN_PATCHES },
];

const prepared = [];

for (const target of TARGETS) {
  const file = readIfExists(target.rel);
  if (!file) {
    throw new Error("Missing file: " + target.rel);
  }
  let t = file.text;

  // Prepend import (idempotent: skip if already present).
  const needsImport = !t.includes(target.importLine.trim());
  if (needsImport) {
    if (t.startsWith("/*") || t.startsWith("/\*")) {
      // Insert after a leading block comment for readability.
      const end = t.indexOf("*/");
      if (end !== -1) {
        t = t.slice(0, end + 2) + "\n" + target.importLine + t.slice(end + 2).replace(/^\n/, "\n");
      } else {
        t = target.importLine + t;
      }
    } else {
      t = target.importLine + t;
    }
  }

  for (const patch of target.patches) {
    const c = countOf(t, patch.needle);
    if (c !== 1) {
      throw new Error(
        target.rel + " — " + patch.label + ": expected exactly 1 occurrence, found " + c
      );
    }
  }
  prepared.push({ ...target, text: t });
}

/* --------------------------- apply pass (write) --------------------------- */

for (const item of prepared) {
  let t = item.text;
  for (const patch of item.patches) {
    t = t.replace(patch.needle, patch.replacement);
  }
  fs.writeFileSync(item.p || item.rel, t, "utf8");
}

console.log("connect-text: all patches applied.");
