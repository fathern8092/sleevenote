# Connect Sleevenote

1. Open [Sleevenote](https://fathern8092.github.io/mini-apps/sleevenote/) on your phone. In **Settings → Scanner connection**, choose **Generate code** and **Copy code**. Keep this code private.
2. Enable billing on your [OpenAI API project](https://platform.openai.com/settings/organization/billing/overview) and [create a project API key](https://platform.openai.com/api-keys) with Responses API access.
3. [Deploy the Worker to your Cloudflare account](https://deploy.workers.cloudflare.com/?url=https://github.com/fathern8092/mini-apps/tree/main/sleevenote/worker). Cloudflare may ask you to connect GitHub and create a copy of the Worker project. Supply the OpenAI key as `OPENAI_API_KEY` and the generated phone code as `SCAN_TOKEN`. If the deploy screen skips these fields, open the Worker’s **Settings → Variables and Secrets**, add both as secrets, and deploy the change.
4. Copy the deployed HTTPS address ending in `.workers.dev` into Sleevenote’s **Worker URL** field and choose **Check & save connection**. This checks the Worker and your code. The first scan also checks the model key and billing.

Sleeve images are resized on the phone. Each photo joins a queue on the device with the taste profile in use at capture. While Sleevenote is open and online, it sends one JPEG at a time. Failed or interrupted scans stay in the queue for individual retry. Recognition uses the OpenAI Responses API with image input and storage disabled for the response. The Worker has no application database.

## Optional Discogs matching

For automatic catalogue matching, add a [Discogs personal access token](https://www.discogs.com/settings/developers) as the Worker secret `DISCOGS_TOKEN` and deploy the change. The Worker searches using a visible catalogue number or artist and album, then checks candidate names against the scan. Catalogue styles populate the genre field. Album matches do not establish an exact pressing.

After the basic result appears, the app looks up the lowest current Discogs asking price in GBP for a reference vinyl release. When the Worker supplies no release link, the app searches Discogs directly by catalogue number or artist and album and checks the vinyl format and names. If Discogs requests authentication, **Settings → Discogs pricing** can verify and save a personal Discogs token on the device. This route also works with existing Workers. If the catalogue search misses or a pressing has no price, the app also checks the artist and title, including alternative spellings, and can quote another vinyl edition as a reference. A manually chosen release stays pinned. The quote and release link are saved against the scan on this device. Opening an older history entry refreshes expired quotes. The app identifies the service that failed and retries temporary lookup failures up to twice. If matching fails, open the saved scan, choose **Use a Discogs release**, and enter the URL or numeric ID of the vinyl pressing. This retrieves the listing price without repeating recognition.

The reveal and scan history link to the matched Discogs album as soon as the background search verifies it. When the pressing search misses, Sleevenote also searches Discogs master releases across formats. On an unresolved scan, use **Edit search** to correct the artist, album or catalogue number, or tap a suggested pressing when its details match the sleeve.

After the first direct searches miss, the background lookup asks the Worker for up to two short searches using the scan’s names, sleeve clues and description. The lookup can include the saved, size-limited JPEG preview so both the planner and final comparison can check printed clues. Sleevenote also checks a compact signature of the framed jacket against verified reference artwork, currently the 1973 Hosono House design. A visual match supplies the Discogs master, while pressing evidence is checked separately. Discogs supplies the master album candidates for unresolved scans. GPT-6.1 Terra reads the sleeve using low reasoning effort. GPT-4.1 mini plans the background searches. GPT-6.1 Sol compares the returned candidates in the background using low reasoning effort and the Ultrafast service tier. It can select a returned candidate or abstain. A likely album link can appear before a reference vinyl price is available. The lookup uses the existing OpenAI binding and can search with the Worker’s Discogs token or the phone’s Discogs connection. Older Workers continue to support the direct search. Deploy the updated Worker to enable the `/album-match` route.

After identification, Terra researches the exact recording’s sound, strengths, weaknesses and critical reception and compares cited evidence with the taste profile saved at capture. Genre agreement alone is insufficient for a recommendation. Older verdicts refresh when the scan is opened. This uses the existing OpenAI key and incurs web-search and model usage.

The **About this album** section requests a cited introduction to the artist, their musical scene and the place of the recording in their career in the background. It uses the album and artist names, including Japanese forms when available. Each saved scan retains its note and sources, and older scans refresh album-only notes when expanded. This also incurs OpenAI web-search and model usage.

## Family Table ingredient matching

The same Worker also serves Family Table through authenticated `POST /shopping-list/normalize`. It uses the existing `OPENAI_API_KEY` and `SCAN_TOKEN`; no new key or database is required. `GET /connection` continues to return `ready: true` and also advertises `shoppingList: true`.

Family Table reads the Sleevenote connection already saved in the same browser. It sends only ingredient IDs, ingredient lines, parsed names and flags for optional, alternative or unparsed lines. The Worker permits the existing GitHub Pages origin and requires the private scanner access code before a paid request. Keep the OpenAI key and scanner code out of published source.

The implementation lives in `shopping.mjs`. It uses `gpt-6-luna` through the Responses API with structured JSON, `reasoning: { effort: "none" }`, `store: false` and no tools. The model groups source IDs and copies a name from one of their source lines. The frontend validates the grouping and does all quantity arithmetic. Every source must appear exactly once; optional, alternative and `opaque` lines remain singleton groups. The parser marks unsupported quantity phrases as opaque so that, for example, an unparsed pint or dozen cannot lose its meaning through a renamed group. Invalid output, refusal, incomplete responses and network failures are reported without exposing credentials or raw upstream responses. The frontend keeps its immediately generated basic list on every AI failure.

Requests are bounded to 64 KiB, 150 sources, 400 characters of text and 120 characters per non-empty name. There is one 35-second model call, with a bounded response and output-token limit. This route cannot select a different model, browse URLs or supply tools. Lists are not saved by the Worker.

Request:

```json
{
  "sources": [
    {"id":"s1","text":"2 onions","name":"onions","optional":false,"alternative":false},
    {"id":"s2","text":"2 onions, diced","name":"onions","optional":false,"alternative":false}
  ]
}
```

Response:

```json
{"groups":[{"name":"onions","sourceIds":["s1","s2"]}]}
```

The current production Worker is <https://sleevenote.thedosullivan.workers.dev>. Its deployment source is [fathern8092/sleevenote](https://github.com/fathern8092/sleevenote); pushes to that repository's `main` trigger Cloudflare Workers Builds. `mini-apps/sleevenote/worker/` is a reviewable mirror, not the deployment trigger. Keep the shopping module aligned in both locations and apply route changes without replacing unrelated scanner differences. Verify the deployment commit's **Workers Builds: sleevenote** check and the live authenticated route before releasing the Family Table frontend.

Run `node --test shopping.test.mjs` from this directory. See [Family Table documentation](https://github.com/fathern8092/mini-apps/blob/main/recipes/README.md#shopping-lists) for the user flow, exports and the relationship between GitHub Pages, the shared cookbook API and this AI service.

## Existing checkout

To deploy directly from this directory with Wrangler, run `npx wrangler deploy`, then `npx wrangler secret put OPENAI_API_KEY` and `npx wrangler secret put SCAN_TOKEN`. Enter each value at its prompt. The Worker rejects scans until both secrets are configured.

Sleevenote searches available Japanese and Latin artist/title combinations and ranks tentative catalogue suggestions separately from verified matches. The Worker prompts for both forms when supported by the sleeve or a known album credit.
