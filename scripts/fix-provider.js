/**
 * One-time fix for lib/textFallback.ts:
 *  1. Root-array wrapping must apply to Groq/Mistral even when the caller's
 *     URL is a Gemini URL (fallbackCampaign calls with a Gemini flash URL,
 *     so the old url.includes() check wrongly disabled wrapping).
 *  2. The Gemini leg must use the fixed gemini-2.5-flash endpoint, not the
 *     caller's URL (lite quota was depleted).
 *  3. The Gemini leg must validate the parsed payload against the request's
 *     responseSchema before accepting it (strict TS).
 *
 * CommonJS, fs only, no env reads, no shell commands.
 * Run with: node scripts/fix-provider.js
 */
const fs = require("fs");
const path = require("path");

const FILE = path.resolve(process.cwd(), "lib/textFallback.ts");

const REPLACEMENTS = [
  {
    label: "remove url.includes() guard so root-array wrapping applies to Groq/Mistral always",
    from: ' && !url.includes("generativelanguage.googleapis.com")',
    to: "",
  },
  {
    label: "route the Gemini leg to the fixed gemini-2.5-flash endpoint",
    from: "await geminiOriginal(url, gemini, init, signal)",
    to: "await geminiOriginal(GEMINI_TEXT_URL, gemini, init, signal)",
  },
  {
    label: "validate Gemini leg payload against responseSchema (strict TS)",
    from: "return text.trim() ? shaped(text) : null;",
    to: [
      "if (!text.trim()) return null;",
      "try {",
      "  const parsed = JSON.parse(text) as unknown;",
      "  const { schema } = parseBody(init);",
      "  if (!matches(parsed, schema)) return null;",
      "} catch { return null; }",
      "return shaped(text);",
    ].join("\n"),
  },
];

function main() {
  let text;
  try {
    text = fs.readFileSync(FILE, "utf8");
  } catch {
    throw new Error("Cannot read " + FILE + " — run from the project root.");
  }

  // Assert every anchor exists exactly once BEFORE writing anything.
  for (const r of REPLACEMENTS) {
    const count = text.split(r.from).length - 1;
    if (count !== 1) {
      throw new Error("Anchor \"" + r.label + "\" expected exactly 1 occurrence, found " + count);
    }
  }

  // Apply.
  for (const r of REPLACEMENTS) {
    text = text.replace(r.from, r.to);
  }

  fs.writeFileSync(FILE, text, "utf8");
  console.log("fix-provider: all 3 patches applied to lib/textFallback.ts.");
}

main();
