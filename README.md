# Connect Sleevenote

1. Open [Sleevenote](https://fathern8092.github.io/mini-apps/sleevenote/) on your phone. In **Settings → Scanner connection**, choose **Generate code** and **Copy code**. Keep this code private.
2. Enable billing on your [OpenAI API project](https://platform.openai.com/settings/organization/billing/overview) and [create a project API key](https://platform.openai.com/api-keys) with Responses API access.
3. [Deploy the Worker to your Cloudflare account](https://deploy.workers.cloudflare.com/?url=https://github.com/fathern8092/mini-apps/tree/main/sleevenote/worker). Cloudflare may ask you to connect GitHub and create a copy of the Worker project. Supply the OpenAI key as `OPENAI_API_KEY` and the generated phone code as `SCAN_TOKEN`. If the deploy screen skips these fields, open the Worker’s **Settings → Variables and Secrets**, add both as secrets, and deploy the change.
4. Copy the deployed HTTPS address ending in `.workers.dev` into Sleevenote’s **Worker URL** field and choose **Check & save connection**. This checks the Worker and your code. The first scan also checks the model key and billing.

Sleeve images are resized on the phone. Each photo joins a queue on the device with the taste profile in use at capture. While Sleevenote is open and online, it sends one JPEG at a time. Failed or interrupted scans stay in the queue for individual retry. Recognition uses the OpenAI Responses API with image input and storage disabled for the response. The Worker has no application database.

## Optional Discogs matching

For automatic catalogue matching, add a [Discogs personal access token](https://www.discogs.com/settings/developers) as the Worker secret `DISCOGS_TOKEN` and deploy the change. The Worker searches using a visible catalogue number or artist and album, then checks candidate names against the scan. When catalogue styles are available, a short text-only model request uses them to reassess the recommendation. Otherwise the sleeve-based estimate and a manual Discogs search link remain available. Album matches do not establish an exact pressing.

After the basic result appears, the app looks up the lowest current Discogs asking price in GBP for a reference vinyl release. When the Worker supplies no release link, the app searches Discogs directly by catalogue number or artist and album and checks the vinyl format and names. If Discogs requests authentication, **Settings → Discogs pricing** can verify and save a personal Discogs token on the device. This route also works with existing Workers. If the catalogue search misses or a pressing has no price, the app also checks the artist and title, including alternative spellings, and can quote another vinyl edition as a reference. A manually chosen release stays pinned. The quote and release link are saved against the scan on this device. Opening an older history entry refreshes expired quotes. The app identifies the service that failed and retries temporary lookup failures up to twice. If matching fails, open the saved scan, choose **Use a Discogs release**, and enter the URL or numeric ID of the vinyl pressing. This retrieves the listing price without repeating recognition.

The reveal and scan history link to the matched Discogs album as soon as the background search verifies it. When the pressing search misses, Sleevenote also searches Discogs master releases across formats. On an unresolved scan, use **Edit search** to correct the artist, album or catalogue number, or tap a suggested pressing when its details match the sleeve.

After the first direct searches miss, the background lookup asks the Worker for up to two short searches using the scan’s names, sleeve clues and description. Discogs supplies the master album candidates. The model can select a returned candidate or abstain. A likely album link can appear before a reference vinyl price is available. The lookup uses the existing OpenAI binding and can search with the Worker’s Discogs token or the phone’s Discogs connection. Older Workers continue to support the direct search. Deploy the updated Worker to enable the text-only `/album-match` route.

## Existing checkout

To deploy directly from this directory with Wrangler, run `npx wrangler deploy`, then `npx wrangler secret put OPENAI_API_KEY` and `npx wrangler secret put SCAN_TOKEN`. Enter each value at its prompt. The Worker rejects scans until both secrets are configured.

Sleevenote searches available Japanese and Latin artist/title combinations and ranks tentative catalogue suggestions separately from verified matches. The Worker prompts for both forms when supported by the sleeve or a known album credit.
