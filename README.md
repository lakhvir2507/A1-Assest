# LocalLift AI

**Find a quiet sales day, plan a promotion and measure what it earned.**

LocalLift AI is a marketing workspace for cafés, shops and service businesses. An owner can record daily sales, compare weekdays, draft a campaign, create a poster or reel, and track redemptions with QR codes.

[Quick start](#quick-start) · [Try a café campaign](#try-a-café-campaign) · [AI features](#ai-features) · [Optional integrations](docs/integrations.md) · [Testing](#testing)

![LocalLift AI dashboard showing a sample café’s revenue, order volume and quietest weekday](docs/dashboard.jpg)

*Dashboard preview with fictional café data. The app starts with your own business profile and sales entries.*

## Try the interactive demo

Select **Try demo** on the landing page or open [the local demo](http://localhost:3000/demo). Maple Cafe starts with 30 completed days and three sample campaigns. Add today’s sales, create a Tuesday promotion and try two QR offers.

Demo edits use tab session storage. They survive reloads, expire after 24 hours and can be cleared with **Exit demo**. **Reset** restores the sample without replenishing allowances. Team access, live publishing and account changes are excluded. Use fictional information only.

Each browser cookie gets 3 image requests, 5 shared text requests, 2 shared research requests and 2 voice requests per 24 hours. Requests count even on provider errors. Local exports are unrestricted. The counter function stores hashed visitor IDs separately from owner data and prunes expired counters on subsequent requests. Clearing cookies or changing browsers can start another allowance. Set provider-side spending caps before opening the demo to a large audience.

## What you can do

| Workspace | Tools |
| --- | --- |
| Business | Log daily revenue, orders, new customers and ad spend. Compare 7, 30 and 90 days. |
| Campaigns | Get a timing suggestion, research trends, save drafts, plan a week and generate campaign packs. |
| Creative studio | Set a logo and colours, export PNG or JPEG posters, and make 15-second reels with optional narration. |
| Plan & publish | Build a content calendar, plan for festivals, share copy manually and export Instagram reminders. |
| Growth | Research competitors, draft review replies, track customer follow-ups, check a Google listing and plan an ad budget. |
| Results & reports | Compare two offers, record QR redemptions, calculate profit and print a campaign report to PDF. |
| Agency | Keep client calendars separate and grant teammates viewer or editor access to a saved calendar. |

The sidebar opens with essential tools. Select **Show all tools** or press **Ctrl + K** to search the full list.

## Quick start

Use Node.js 22 with npm, a Supabase project and a modern browser. Run the commands from the folder containing `package.json`. You can test the core workflow without any AI keys.

### 1. Install dependencies

```sh
npm ci
```

Copy [`.env.local.example`](.env.local.example) to `.env.local` if you do not already have one. Fill in the project URL and publishable key from Supabase.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Keep `.env.local` private. Only browser-safe values belong in `NEXT_PUBLIC_*` variables. The standard app does not need a Supabase secret or service-role key.

### 2. Set up Supabase

For a **fresh database**, open the Supabase SQL Editor and run these files in order. On an existing project, check which migrations have already run before applying missing ones.

| Order | Migration | Purpose |
| --- | --- | --- |
| 1 | [Businesses](supabase/migrations/20250601000000_create_businesses.sql) | Owner profiles and onboarding |
| 2 | [Daily metrics](supabase/migrations/20261224000000_daily_metrics.sql) | Sales and analytics |
| 3 | [Campaigns](supabase/migrations/20261224000001_campaigns.sql) | Drafts, tests and results |
| 4 | [Workspaces](supabase/migrations/20261225000001_workspaces.sql) | Client records, brand kits and calendars |
| 5 | [Calendar team](supabase/migrations/20261226000001_calendar_team.sql) | Restricted calendar sharing |
| 6 | [Demo limits](supabase/migrations/20261227000000_demo_limits.sql) | Isolated visitor counters for live demo AI |

Enable email sign-in in Supabase Authentication. Under URL Configuration, set the site URL to `http://localhost:3000` and allow the two redirects used by the app.

```text
http://localhost:3000/auth/callback?next=/onboarding
http://localhost:3000/auth/callback?next=/reset-password
```

### 3. Start the app

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000), create an account, confirm your email if prompted and complete your business profile. Restart the server after changing environment variables.

## Try a café campaign

Use a separate demo account with no existing sales. This example needs no public posts or real customer messages.

1. **Set up a café.** Add Coffee at ₹200 and keep Tuesday and Friday open.
2. **Log four days.** Use the last two completed Tuesdays and Fridays. Enter ₹800 and 8 orders on each Tuesday, then ₹2,000 and 20 orders on each Friday.
3. **Check Overview.** The 30-day view should show ₹5,600 in revenue, 56 orders and ₹100 per order. The growth assistant should identify Tuesday as the quieter weekday.
4. **Create a campaign.** Choose Coffee, enter a Tuesday offer, select the channel and date, then choose **Continue to draft**. Edit the copy and click **Save current**. Reopen it from **Saved campaigns** to confirm it was saved.
5. **Make a promotion.** In **Poster studio**, export a poster. In **Reel studio**, select **Create 15s reel**. Keep the tab visible until the export finishes.
6. **Measure the outcome.** Open **A/B tests & QR**, select the saved campaign and compare two discounts. Record test redemptions, reach and spend. Transfer the totals to **Results & reports**, review them, choose **Save results**, then **Preview PDF report**.

**How to read the numbers.** The assistant compares average revenue on open weekdays with at least two entries each. It needs two comparable weekdays to suggest a quiet day. Campaign profit equals revenue minus product costs and marketing spend. Marketing ROI is profit divided by marketing spend, expressed as a percentage. With zero spend, ROI is left blank.

## AI features

Add only the server-side credentials you need to `.env.local`. Providers may impose quotas or charges. Review generated copy, prices and source dates before publishing.

| Feature | Configuration |
| --- | --- |
| Campaign recommendations, AI poster artwork and English narration | Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` for Workers AI. The campaign route requires both even when other text providers are available. |
| Text generation | Configure `GROQ_API_KEY`, `GEMINI_API_KEY` and/or `MISTRAL_API_KEY`. The shared text helper tries configured providers in that order. |
| Trend and competitor research | Gemini with Google Search runs first when configured. Alternatives include Groq selecting Google News headlines and Mistral Web Search. A listing alone does not prove a current discount. |
| Video clips | Standard reels use browser rendering. Optional Wan clips require a separate Google Colab GPU session or a configured local ComfyUI server. |

Generation and research send relevant inputs to external providers. Use fictional data for demos. Keep customer details and credentials out of prompts.

## Sharing and storage

- **Save on device** keeps the draft in the current browser. **Save current** creates a campaign in the library. Check the storage label before switching devices.
- **Save client** persists workspace changes. If the app reports device-only storage, reconnect before relying on another device.
- **Calendar reminders** require importing the downloaded file. The owner still publishes the post manually.
- **Social accounts** do not have self-service Meta sign-in. Direct publishing, scheduled workers and automated templates require additional setup. Leave them disabled for a demo.

See [Integration and operations notes](docs/integrations.md) for account permissions, worker settings, local video models and troubleshooting.

## Testing

```sh
npm run typecheck
node scripts/check-social.cjs
node scripts/check-instagram.cjs
node scripts/check-video.cjs
```

These checks use local fixtures for provider behavior. They do not verify live delivery. The [team permissions test](scripts/check-team.cjs) requires PGlite separately. The [research test](scripts/check-research.cjs) uses real provider quota and simulates a Gemini rate limit to verify fallback.

For demo quota tests, run `node scripts/check-demo.cjs` with PGlite installed. For browser checks, run `python scripts/check-demo-ui.py` with Playwright and Chromium while the local dev server is running. Set `CHROME_PATH` to use an existing Chrome installation.

## Deployment

Use a Next.js host that supports server routes. Set the environment variables on the host, change `NEXT_PUBLIC_SITE_URL` to your HTTPS origin and add the matching production callbacks in Supabase. Stop the local dev server before testing the production build.

```sh
npm run build
npm start
```

Before sharing the site, test sign-in, password recovery, saving a campaign, reopening it on another device and exporting a poster. Scheduled jobs need their own worker process.

## Project structure

| Path | Contents |
| --- | --- |
| [app/](app/) | Next.js App Router pages, authentication, dashboard and API routes |
| [components/dashboard/](components/dashboard/) | React components for analytics, campaigns, creative tools and reporting |
| [lib/](lib/) | Supabase clients, business logic, research and text provider fallback |
| [supabase/migrations/](supabase/migrations/) | PostgreSQL schema and access policies |
| [scripts/](scripts/) | Verification scripts and optional publishing workers |

Built with Next.js 14, React 18, TypeScript and Supabase. The creative tools use browser canvas and media recording APIs.

**Development note.** This independent version includes work completed outside A1Asset AI Studio. Keep it separate from any submission that requires Studio-only development.

