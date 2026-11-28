# Connect Sleevenote

1. Open [Sleevenote](https://fathern8092.github.io/mini-apps/sleevenote/) on your phone. In **Connection**, choose **Generate code** and **Copy code**. Keep this code private.
2. Enable billing on your [OpenAI API project](https://platform.openai.com/settings/organization/billing/overview) and [create a project API key](https://platform.openai.com/api-keys) with Responses API access.
3. [Deploy the Worker to your Cloudflare account](https://deploy.workers.cloudflare.com/?url=https://github.com/fathern8092/mini-apps/tree/main/sleevenote/worker). Cloudflare may ask you to connect GitHub and create a copy of the Worker project. Supply the OpenAI key as `OPENAI_API_KEY` and the generated phone code as `SCAN_TOKEN`. If the deploy screen skips these fields, open the Worker’s **Settings → Variables and Secrets**, add both as secrets, and deploy the change.
4. Copy the deployed HTTPS address ending in `.workers.dev` into Sleevenote’s **Worker URL** field and choose **Check & save connection**. This checks the Worker and your code. The first scan also checks the model key and billing.

Sleeve images are resized on the phone. The phone sends one JPEG and the current taste profile per scan. A failed scan retains the last photo for retry on that device. Recognition uses the OpenAI Responses API with image input and storage disabled for the response. The Worker has no application database.

## Optional Discogs matching

For automatic catalogue matching, add a [Discogs personal access token](https://www.discogs.com/settings/developers) as the Worker secret `DISCOGS_TOKEN` and deploy the change. The Worker searches using a visible catalogue number or artist and album, then checks candidate names against the scan. When catalogue styles are available, a short text-only model request uses them to reassess the recommendation. Otherwise the sleeve-based estimate and a manual Discogs search link remain available. Album matches do not establish an exact pressing.

## Existing checkout

To deploy directly from this directory with Wrangler, run `npx wrangler deploy`, then `npx wrangler secret put OPENAI_API_KEY` and `npx wrangler secret put SCAN_TOKEN`. Enter each value at its prompt. The Worker rejects scans until both secrets are configured.
