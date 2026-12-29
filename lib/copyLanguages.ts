export const copyLanguages = {
  English: {lang:"en",script:"Latin",letters:/[a-z]/i},
  Hindi: {lang:"hi",script:"Devanagari",letters:/[\u0904-\u0939]/},
  Punjabi: {lang:"pa",script:"Gurmukhi",letters:/[\u0a05-\u0a39]/},
  Marathi: {lang:"mr",script:"Devanagari",letters:/[\u0904-\u0939]/},
  Gujarati: {lang:"gu",script:"Gujarati",letters:/[\u0a85-\u0ab9]/},
  Bengali: {lang:"bn",script:"Bengali",letters:/[\u0985-\u09b9]/},
  Tamil: {lang:"ta",script:"Tamil",letters:/[\u0b85-\u0bb9]/},
} as const;

export type CopyLanguage = keyof typeof copyLanguages;
export function isLanguage(name:unknown):name is CopyLanguage {
  return typeof name==="string" && Object.prototype.hasOwnProperty.call(copyLanguages,name);
}

// Require explicit numeric offer terms to survive translation. Review is still
// necessary for phrasing, dates and conditions expressed in natural language.
export function keepsOffer(original:string,copy:string) {
  const giveaways = /\b(?:free|complimentary|bogo)\b|मुफ़?्त|फ्री|ਨਿਸ਼ੁਲਕ|ਮੁਫ਼?ਤ|ਫ੍ਰੀ|मोफत|મફત|বিনামূল্যে|ফ্রি|இலவச/iu;
  if (giveaways.test(copy) && !giveaways.test(original)) return false;
  function terms(value:string) {
    const normalized=value.normalize("NFKC").replace(/[,\u200b]/g,"")
      .replace(/[०-९੦-੯০-৯૦-૯௦-௯]/g, digit => String((digit.charCodeAt(0)-6)%16));
    return new Set(Array.from(normalized.matchAll(/(\d+(?:\.\d+)?)\s*%|(?:₹|INR\b|\bRs\.?)\s*(\d+(?:\.\d+)?)/gi),
      match=>match[1] ? Number(match[1])+"%" : "₹"+Number(match[2])));
  }
  const expected=terms(original), actual=terms(copy);
  return actual.size===expected.size && [...expected].every(t=>actual.has(t));
}
