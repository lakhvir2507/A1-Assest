// Node 22+ with --experimental-strip-types
import assert from "node:assert/strict";
import {keepsOffer} from "../lib/copyLanguages.ts";
import {parseSales} from "../lib/salesCsv.ts";
assert.ok(keepsOffer("10% off ₹200","₹200 पर १०% की छूट"));
assert.ok(keepsOffer("10% off","੧੦% ਦੀ ਛੋਟ"));
assert.ok(!keepsOffer("10% off","10% off plus free refill"));
assert.ok(!keepsOffer("10% off","15% off"));
assert.ok(!keepsOffer("Coffee","Coffee ₹500"));
const parse = text=>parseSales("date,revenue,orders\n"+text,"2026-12-28");
assert.equal(parse("2026-12-28,100.01,1")[0].revenue_paise,10001);
for(const line of ["2026-12-29,0,0","2026-12-28,0.001,1","2026-11-31,0,0","2026-12-28,1,0","2026-12-28,0,0\n2026-12-28,1,1","2026-01-01,0,0","2026-12-28,=1,0"]) assert.throws(()=>parse(line));
console.log("Offer safeguards and CSV validation passed.");

// Simulate an incorrect script, a changed discount and finally a valid translation.
import {fallbackCampaign} from "../lib/textFallback.ts";
const savedFetch=globalThis.fetch;
const keys=["GROQ_API_KEY","GEMINI_API_KEY","MISTRAL_API_KEY"];
const savedKeys=keys.map(name=>process.env[name]);
let calls=0;
try {
  keys.forEach(name=>{process.env[name]="test"});
  globalThis.fetch=async()=>{
    const headline=["10% off","15% ਛੋਟ","10% ਛੋਟ"][calls++];
    const content=JSON.stringify({headline,caption:"ਅੱਜ ਹੀ ਆਓ",cta:"ਆਓ",recommendation:"Try it."});
    return Response.json(calls===2 ? {candidates:[{content:{parts:[{text:content}]}}]} : {choices:[{message:{content}}]});
  };
  const result=await fallbackCampaign("Test","Coffee",true,
    value=>value.headline.includes("ਛੋਟ") && keepsOffer("10% off",value.headline));
  assert.equal(calls,3);
  assert.equal(JSON.parse(result.response).headline,"10% ਛੋਟ");
  console.log("Provider fallback for language and offer mismatch passed.");
} finally {
  globalThis.fetch=savedFetch;
  keys.forEach((name,i)=>{if(savedKeys[i]===undefined) delete process.env[name]; else process.env[name]=savedKeys[i]});
}
