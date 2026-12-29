# LocalLift AI · System architecture

[Open the full-resolution diagram](./architecture.png) · [Try the interactive demo](https://a1-assest-hackathon.vercel.app/demo)

![React connects to the Next.js server and Supabase. Next.js verifies requests, reads sales records and manages calls to external AI services. The workflow and data boundaries are described below.](./architecture.png)

## How a café plans a Tuesday offer

1. **Find the slow day.** The owner logs sales or imports a CSV. [Next.js server actions](../app/dashboard/actions.ts) validate the data and reject duplicate dates. Supabase stores the records in PostgreSQL.
2. **Understand the numbers.** The [dashboard](../components/dashboard/Health.tsx) calculates a health score from logged sales. AI can explain the score. The calculation works independently of the AI providers.
3. **Prepare an offer.** The owner checks the margin and chooses a language. The [campaign route](../app/api/campaign/route.ts) tries configured [text providers](../lib/textFallback.ts) in sequence and can fall back to Cloudflare. It checks the writing system and offer amounts before returning multilingual copy. The browser combines the artwork, branding and text into a poster.
4. **Compare sales.** The [results view](../components/dashboard/Comparison.tsx) compares campaign day revenue with the same weekday one week earlier. The difference shows what changed. Other factors can also affect sales.

## Where data lives

- **Signed-in owners** use Supabase Auth. [Database policies](../supabase/migrations/) restrict access to business records. Owners can grant teammates access to a client calendar.
- **Demo visitors** edit [sample records](../lib/demo/client.ts) in the current tab. The server checks [separate usage counters](../lib/demo/quota.ts) before sending AI requests. Demo changes stay out of owner records.
- **AI services** receive relevant inputs through Next.js routes. API keys stay on the server. [Research](../app/api/trends/route.ts) uses its own [source-based fallback](../lib/research.ts), separate from campaign copy generation.
