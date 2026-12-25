# Integration and operations notes

[Back to the quick start](../README.md)

These options are independent. Leave automatic delivery off until you have tested the destination, credentials and worker configuration. Paths and commands below are relative to the repository root.

## Workspace sync

Open **Show all tools → Agency clients**. Choose **New client**, enter the location and featured product, then **Save client**. If you see device-only storage, use a private browser profile. When the connection returns, import any missing device records and save each separately. Existing cloud records take priority.

## Browser exports and manual reminders

In the reel editor choose Use your own clip. MP4 and WebM files stay local. Short clips loop, longer clips have a start slider, and the original audio is muted. Add optional narration and keep the tab visible through export.

In Instagram choose Calendar reminder. Save client, download the event and import it into your calendar. The alert is set for ten minutes before the planned time. Captions and optional media links are included in the file. Removing or changing a reminder in LocalLift does not update imported copies. Mark posted records your own manual action. The Instagram worker ignores manual reminders.

## Narration and reports
In **Reel studio**, expand Voiceover. Generate English narration with Cloudflare Aura 2 or upload a recording in any language. Generating speech sends the script to Cloudflare using the same server credentials as poster generation. Quotas apply. Uploaded audio stays in the browser. Keep the track under 14.8 seconds and leave the tab visible during export. Reels are animated artwork with captions.

In **Results & reports**, select a campaign and choose Preview PDF report. The summary uses the current form, including unsaved changes. The comparison shows saved A/B figures separately. Use A/B totals below first if all sales belong to the test. Choose Print / Save PDF and select Save as PDF. Disable print headers and footers for a clean copy.

## Social publishing

For manual sharing, open **Social publishing** and confirm the destination in the device share sheet or WhatsApp. Facebook Page text posts require a Page ID and a Page access token with publishing permission. Review the text and destination before confirming. See the [Meta Pages API](https://developers.facebook.com/documentation/pages-api/posts).

Use localhost or a trusted HTTPS deployment. Enter short-lived tokens only in their matching forms. The social route forwards them to the selected provider and does not save them in workspace records. Run `node scripts/check-social.cjs` for offline contract tests.

### Instagram professional publishing
In Content calendar, open a post and select Publish to Instagram. Use an Instagram Login professional account ID and Instagram user token with instagram_business_basic and instagram_business_content_publish. Export Instagram JPEG or a compatible MP4 reel. Host it at a publicly reachable HTTPS URL accessible to Meta. Local URLs and WebM files are unsuitable. Prepare media, check processing, then review the username, link and caption before confirming. Clear the form after use. This is immediate publishing only. If publication is uncertain, check Instagram before trying again.

### Google Business Profile
In Google profile, use the numeric location ID and an OAuth access token with business.manage scope from an account managing that listing. The project needs Business Information API access. The check reads seven fields and flags omissions. It does not edit the listing. Save client to keep the report. Missing data can be legitimate for a service area business. Review the independent manual checklist as well.

### Optional WhatsApp automation
Keep WA_ENABLED unset until a trusted server and the sender are ready. Only use opted-in recipients. Template messages can cost money. Configure a single owner, client and approved static template per deployment. The approved template must have no variables. Never expose server secrets in public variables or source control.

1. In server environment variables set WA_OWNER_ID to the Supabase Auth owner UUID and WA_CLIENT_ID to the workspace ID under Customers. For the primary workspace these IDs match. Set WA_TEMPLATE, WA_LANGUAGE (for example en_US), WA_PHONE_ID (the Meta sender phone number ID), WA_TOKEN (with whatsapp_business_messaging), and SUPABASE_SECRET_KEY. The Supabase secret bypasses row security. Use a trusted private server only. Set NEXT_PUBLIC_SUPABASE_URL as for the app.
2. Configure a trusted scheduler to run `node scripts/send-followup.cjs` once per minute from the project folder with those variables injected. For local testing Node 22 supports `node --env-file=.env.local scripts/send-followup.cjs`. Starting Next.js alone does not run the scheduler.
3. Enable WA_ENABLED=yes for the worker and app and restart. Under Customers select the automatic template, choose a time and confirm consent. Save client. Existing manual reminders never auto-send. To cancel, cancel the queued entry and save before the worker claims it.
4. Each run claims at most one due message using the workspace revision. Refresh to see the latest state. Jobs over one hour late expire. Processing or unconfirmed entries require checking Meta before any manual action. Accepted is not proof of delivery. Pause the scheduler to stop all automatic sends.

## Team accounts

Apply supabase/migrations/20261226000001_calendar_team.sql once after the workspace migration. Until applied the Team access screen cannot load roles. No public signup links are generated.

Each person signs up normally and opens /workspace#team to get their own account ID. Owners choose a saved client, enter the verified teammate ID and confirm a role. Viewers see the name and calendar. Editors can update individual headlines and captions only. Customers, settings, budgets, brand assets, publication queues, membership and publishing stay owner-only. Use Switch role or Revoke to change access. Refresh after a concurrent edit. Revocation affects future reads and writes and cannot erase a copy someone already saw. A new team member can open /workspace#team directly after login.

Test locally with node scripts/check-team.cjs using @electric-sql/pglite installed separately, or set PGLITE to its absolute package directory. This script creates an isolated database.

## AI video clips

For an external GPU, open **Reel studio → AI video**, download the notebook, upload it to [Google Colab](https://colab.research.google.com/), select a GPU runtime and run the cells. Import the resulting MP4 into the reel editor. The notebook includes the prompt. Free GPU availability varies.

### Local ComfyUI

Use a machine capable of running [ComfyUI Wan 2.1](https://comfyanonymous.github.io/ComfyUI_examples/wan/). Model downloads require several GB and compatible hardware. Install current ComfyUI with CreateVideo and SaveVideo nodes. Keep it on the same machine as the Next server at http://127.0.0.1:8188. Do not expose the ComfyUI server publicly. Install these model files under ComfyUI/models:

- diffusion_models/wan2.1_t2v_1.3B_fp16.safetensors
- text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors
- vae/wan_2.1_vae.safetensors

Set LOCAL_VIDEO_OWNER_ID in .env.local to your own Team account ID and restart the app. Open the reel editor, expand AI video, review the prompt and generate. The workflow creates 81 vertical frames at 432 by 768 and 16 fps. Download the raw shot or use Create 15s reel to loop it with the existing captions, brand and optional voiceover. Stay on the page until export. Stop checking ends polling only. Local output files remain in ComfyUI/output until removed. The local exporter does not require paid video credits. Test the mocked route with node scripts/check-video.cjs.

## Instagram scheduled posts

The scheduled worker is separate from manual reminders. This configuration supports one account per installation.

Configure the Next server and a separate trusted scheduled worker with IG_OWNER_ID (Team account UUID), IG_CLIENT_ID (workspace UUID), IG_ACCOUNT_ID (numeric professional Instagram ID), IG_USERNAME (without @), IG_TOKEN (Instagram Login publishing access token), NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and IG_ENABLED=yes. Scope one account to one owner and workspace per installation. The secret key bypasses database row security. Keep it server-only. Do not add real tokens to this repository.

Schedule node scripts/send-instagram.cjs once per minute on the trusted server with these variables. The web app does not launch the worker. Keep it disabled during testing. The offline test command is node scripts/check-instagram.cjs.

Choose /workspace#instagram. Review the exact caption, public HTTPS JPEG or MP4 URL, destination and local start time. Confirm and Save client. Each invocation processes one due job or checks one prepared container. Posting starts after processing, typically one or more runs later. Unprocessed jobs over one hour late expire. To cancel, save the cancellation before the worker claims the entry. A crash or ambiguous publish can leave a claimed or unconfirmed state. Check Meta before manually scheduling a replacement. Refresh the saved workspace for status. Editing calendar copy does not change queued posts.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Profile setup or analytics are unavailable | Confirm that the Supabase project matches your environment file and that the required migrations ran successfully. |
| Email links return to localhost | Update the site origin and callback URLs in both the deployment and Supabase. Rebuild the app and request a new link. |
| No quiet day appears | Log at least two entries for each of two open weekdays with different average sales. |
| Research returns no verified offer | Check the location, product and dates. A general business listing is not evidence of a promotion. |
| A reel has no audio | Uploaded video audio is muted. Add a voiceover and check the exported file in a compatible browser. |
| A scheduled job is still pending | Check the worker schedule and server logs. Verify the provider's delivery status before retrying. |

