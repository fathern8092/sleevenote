# Historical Sleevenote deployment source

**Retired as the production deployment source on 6 December 2026.** The shared Mini Apps AI backend now lives in [`fathern8092/mini-apps/services/ai`](https://github.com/fathern8092/mini-apps/tree/main/services/ai). Make all future backend changes there.

The existing Cloudflare Worker is still named `sleevenote` and keeps its existing address and runtime secrets. Cloudflare now builds from the Mini Apps repository's `main` branch, with root directory `services/ai`. This repository's Git deployment connection for that Worker has been disconnected. The source files here remain historical reference and must not be maintained or deployed as a second backend.

The first verified shared-service deployment was [Mini Apps commit `009ef60`](https://github.com/fathern8092/mini-apps/commit/009ef601bb3f924c504be247e143127bb26a5f12). See the [shared-service architecture, deployment status and recovery documentation](https://github.com/fathern8092/mini-apps/blob/main/docs/SHARED-SERVICES.md) for current instructions.

Connect a browser through [Mini Apps connection settings](https://fathern8092.github.io/mini-apps/launcher/settings.html). Existing valid Sleevenote connections migrate automatically. The OpenAI key remains a Cloudflare secret; the browser uses the existing private service access code.

The [Sleevenote app documentation](https://github.com/fathern8092/mini-apps/blob/main/sleevenote/README.md) describes scanning, catalogue matching, pricing and album research. [Family Table documentation](https://github.com/fathern8092/mini-apps/blob/main/recipes/README.md) covers the online cookbook, shopping lists and recipe backups.
