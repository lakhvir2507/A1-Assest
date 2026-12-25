# LocalLift AI · independent development version

These additions were developed outside A1Asset Studio. Keep this version separate from the Studio-only hackathon submission.

## Run locally
1. Install dependencies with `npm ci`. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.
2. For a fresh Supabase installation only, apply the SQL files in supabase/migrations in filename order. Enable email authentication and configure the site URL.
3. Set server variables GEMINI_API_KEY, GROQ_API_KEY, MISTRAL_API_KEY, CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN for enabled providers. Keep .env.local private.
4. Run `npm run dev` and open http://localhost:3000. Run `npm run typecheck` for TS checks and stop dev before `npm run build`.

## Owner workflow
Open Agency & tools from the dashboard. Use New client for each additional business. Set a location and featured item, create a week, review captions and choose Save client. Reload to check cloud persistence. If device mode is shown, use a private browser profile. Once reconnected, import missing device records and save each separately. Existing cloud records take priority. An owner manages all their clients under one login. There are no colleague logins for a shared client.

Review local offer dates and sources before recording them. Google profile checks are self-reported. Budget splits are planning assumptions. Calendar reminders require importing the downloaded file. Only contact customers who agreed to receive messages.

## Publishing
Export posters or silent or narrated vertical reels locally. Browser support determines the recording format. Sharing opens the device share sheet or WhatsApp for manual confirmation. Direct publishing and scheduling support Facebook Page text posts only. Use a Page ID and corresponding Page access token with publishing permission in the publishing form on localhost or HTTPS. Review the destination and text before confirming. Never paste tokens into chat. See [Meta Pages API](https://developers.facebook.com/documentation/pages-api/posts).


## Narration and reports
In the poster editor, expand Voiceover. Generate English narration with Cloudflare Aura 2 or upload a recording in any language. Generating speech sends the script to Cloudflare using the same server credentials as poster generation. Quotas apply. Uploaded audio stays in the browser. Keep the track under 14.8 seconds and leave the tab visible during export. Reels are animated artwork with captions.

In Campaign results, select a campaign and choose Preview PDF report. The summary uses the current form, including unsaved changes. The comparison shows saved A/B figures separately. Use A/B totals below first if all sales belong to the test. Choose Print / Save PDF and select Save as PDF. Disable print headers and footers for a clean copy.

## Optional integrations

Use localhost or a trusted HTTPS deployment. Enter short-lived tokens only in their matching forms. The social route forwards them to the selected provider and does not save them in workspace records. Run `node scripts/check-social.cjs` for offline contract tests.

### Instagram professional publishing
In Calendar, open a post and select Publish to Instagram. Use an Instagram Login professional account ID and Instagram user token with instagram_business_basic and instagram_business_content_publish. Export Instagram JPEG or a compatible MP4 reel. Host it at a publicly reachable HTTPS URL accessible to Meta. Local URLs and WebM files are unsuitable. Prepare media, check processing, then review the username, link and caption before confirming. Clear the form after use. This is immediate publishing only. If publication is uncertain, check Instagram before trying again.

### Google Business Profile
In Google profile, use the numeric location ID and an OAuth access token with business.manage scope from an account managing that listing. The project needs Business Information API access. The check reads seven fields and flags omissions. It does not edit the listing. Save client to keep the report. Missing data can be legitimate for a service area business. Review the independent manual checklist as well.

### Optional WhatsApp automation
Keep WA_ENABLED unset until a trusted server and the sender are ready. Only use opted-in recipients. Template messages can cost money. Configure a single owner, client and approved static template per deployment. The approved template must have no variables. Never expose server secrets in public variables or source control.

1. In server environment variables set WA_OWNER_ID to the Supabase Auth owner UUID and WA_CLIENT_ID to the workspace ID under Customers. For the primary workspace these IDs match. Set WA_TEMPLATE, WA_LANGUAGE (for example en_US), WA_PHONE_ID (the Meta sender phone number ID), WA_TOKEN (with whatsapp_business_messaging), and SUPABASE_SECRET_KEY. The Supabase secret bypasses row security. Use a trusted private server only. Set NEXT_PUBLIC_SUPABASE_URL as for the app.
2. Configure a trusted scheduler to run `node scripts/send-followup.cjs` once per minute from the project folder with those variables injected. For local testing Node 22 supports `node --env-file=.env.local scripts/send-followup.cjs`. Starting Next.js alone does not run the scheduler.
3. Enable WA_ENABLED=yes for the worker and app and restart. Under Customers select the automatic template, choose a time and confirm consent. Save client. Existing manual reminders never auto-send. To cancel, cancel the queued entry and save before the worker claims it.
4. Each run claims at most one due message using the workspace revision. Refresh to see the latest state. Jobs over one hour late expire. Processing or unconfirmed entries require checking Meta before any manual action. Accepted is not proof of delivery. Pause the scheduler to stop all automatic sends.

## Team accounts

Apply supabase/migrations/20261226000001_calendar_team.sql once after the workspace migration. Until applied the Team tab cannot load roles. No public signup links are generated.

Each person signs up normally and opens /workspace#team to get their own account ID. Owners choose a saved client, enter the verified teammate ID and confirm a role. Viewers see the name and calendar. Editors can update individual headlines and captions only. Customers, settings, budgets, brand assets, publication queues, membership and publishing stay owner-only. Use Switch role or Revoke to change access. Refresh after a concurrent edit. Revocation affects future reads and writes and cannot erase a copy someone already saw. A new team member can open /workspace#team directly after login.

Test locally with node scripts/check-team.cjs using @electric-sql/pglite installed separately, or set PGLITE to its absolute package directory. This script creates an isolated database.

## Local AI video

Use a machine capable of running [ComfyUI Wan 2.1](https://comfyanonymous.github.io/ComfyUI_examples/wan/). Model downloads require several GB and compatible hardware. Install current ComfyUI with CreateVideo and SaveVideo nodes. Keep it on the same machine as the Next server at http://127.0.0.1:8188. Do not expose the ComfyUI server publicly. Install these model files under ComfyUI/models:

- diffusion_models/wan2.1_t2v_1.3B_fp16.safetensors
- text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors
- vae/wan_2.1_vae.safetensors

Set LOCAL_VIDEO_OWNER_ID in .env.local to your own Team account ID and restart the app. Open the reel editor, expand AI video, review the prompt and generate. The workflow creates 81 vertical frames at 432 by 768 and 16 fps. Download the raw shot or use Create 15s reel to loop it with the existing captions, brand and optional voiceover. Stay on the page until export. Stop checking ends polling only. Local output files remain in ComfyUI/output until removed. The local exporter does not require paid video credits. Test the mocked route with node scripts/check-video.cjs.

## Instagram scheduled posts

Configure the Next server and a separate trusted scheduled worker with IG_OWNER_ID (Team account UUID), IG_CLIENT_ID (workspace UUID), IG_ACCOUNT_ID (numeric professional Instagram ID), IG_USERNAME (without @), IG_TOKEN (Instagram Login publishing access token), NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and IG_ENABLED=yes. Scope one account to one owner and workspace per installation. The secret key bypasses database row security. Keep it server-only. Do not add real tokens to this repository.

Schedule node scripts/send-instagram.cjs once per minute on the trusted server with these variables. The web app does not launch the worker. Keep it disabled during testing. The offline test command is node scripts/check-instagram.cjs.

Choose /workspace#instagram. Review the exact caption, public HTTPS JPEG or MP4 URL, destination and local start time. Confirm and Save client. Each invocation processes one due job or checks one prepared container. Posting starts after processing, typically one or more runs later. Unprocessed jobs over one hour late expire. To cancel, save the cancellation before the worker claims the entry. A crash or ambiguous publish can leave a claimed or unconfirmed state. Check Meta before manually scheduling a replacement. Refresh the saved workspace for status. Editing calendar copy does not change queued posts.

## No-key reel and reminder options

In the reel editor choose Use your own clip. MP4 and WebM files stay local. Short clips loop, longer clips have a start slider, and the original audio is muted. Add optional narration and keep the tab visible through export.

In Instagram choose Calendar reminder. Save client, download the event and import it into your calendar. The alert is set for ten minutes before the planned time. Captions and optional media links are included in the file. Removing or changing a reminder in LocalLift does not update imported copies. Mark posted records your own manual action. The Instagram worker ignores manual reminders.
