# Deployment

Twiggy runs as four processes plus a static site:

| Process | Command | Public? |
|---|---|---|
| `twiggy-commerce` | `node apps/commerce/dist/index.js` | yes (REST) |
| `twiggy-perceptron` | `node apps/perceptron/dist/index.js` | yes (`/mcp`, Genie SSE, eval/voice tokens) |
| `twiggy-voice-worker` | `cd apps/perceptron && tsx src/voice/agent.ts start` | no (connects out to LiveKit) |
| `twiggy-deployment` (VM only) | `node apps/deployment/dist/webhooks/deploy-listener.js` | webhook only |
| `genie-ui` | static `apps/genie-ui/dist` | yes |

All read env from the process environment, or the root `.env` when present. MongoDB must be reachable (Atlas: allow the host's egress IPs or `0.0.0.0/0`). Always set `DB_NAME=twiggy`.

After the first deploy, seed once (idempotent): `pnpm seed`.

## Option A — Render Blueprint (fastest public deploy)

`render.yaml` defines everything:

1. Push the repo to GitHub.
2. Render → **New → Blueprint** → select the repo. Render reads `render.yaml`.
3. Fill the `sync: false` secrets when prompted: `DB_URL`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `LIVEKIT_*`, `SARVAM_API_KEY`. `JWT_SECRET` is generated.
4. Apply. Commerce's build runs `pnpm seed`.
5. If the default service names were taken, update `VITE_API_URL`, `VITE_COMMERCE_URL` (genie-ui) and `GENIE_UI_URL` (shared group) to the real `*.onrender.com` URLs and redeploy genie-ui.

Services listen on `PORT=10000` (`COMMERCE_PORT` / `PERCEPTRON_PORT` set to match). SSE works on Render web services; nothing extra needed.

Check it:
```sh
sh scripts/smoke.sh https://twiggy-perceptron.onrender.com
```

## Option B — Docker (any container host: Fly, Railway, Cloud Run, a VM)

One image, `SERVICE` picks the process:

```sh
docker build -t twiggy .
docker run --env-file .env -e SERVICE=commerce   -p 4020:4020 twiggy
docker run --env-file .env -e SERVICE=perceptron -p 4030:4030 twiggy
docker run --env-file .env -e SERVICE=voice twiggy
# or everything in one container under pm2-runtime:
docker run --env-file .env -e SERVICE=all -p 4020:4020 -p 4030:4030 twiggy
```

The entrypoint seeds on start (`SEED_ON_START=false` to skip). The UI isn't in the image: build it with `VITE_API_URL=... VITE_COMMERCE_URL=... pnpm --filter genie-ui build` and serve `apps/genie-ui/dist` from any static host (with SPA fallback to `index.html`).

## Option C — VM with pm2 + push-to-deploy (mirrors Circuit)

```sh
git clone https://github.com/waygeance/twiggy-genie.git && cd twiggy-genie
corepack enable && npm i -g pm2
# create .env (see README), add DEPLOYMENT_PORT and DEPLOY_WEBHOOK_SECRET
NODE_ENV=production sh scripts/start.sh      # install, build, seed, pm2 startOrRestart
pm2 start ecosystem.config.cjs --only twiggy-deployment
pm2 save && pm2 startup
```

`scripts/start.sh` in production restarts commerce, perceptron and the voice worker but leaves `twiggy-deployment` running, so the listener can redeploy itself. Outside production it runs `turbo run dev workers`.

**Webhook**: GitHub repo → Settings → Webhooks → Payload URL `https://<vm>/api/v1/webhooks/deployment`, content type `application/json`, secret = `DEPLOY_WEBHOOK_SECRET`, *push* events. The listener verifies `X-Hub-Signature-256` (HMAC-SHA256, constant-time), accepts only pushes to `DEPLOY_BRANCH` (default `main`) of `DEPLOY_REPO` (default `waygeance/twiggy-genie`), runs `git pull --ff-only && sh scripts/start.sh`, and rejects overlapping deploys with `503`. `GET /` reports health.

Put nginx/Caddy in front for TLS, routing e.g. `api.` → 4030, `commerce.` → 4020, and disable proxy buffering for SSE paths (`proxy_buffering off;`).

## Post-deploy checklist

- [ ] `POST <perceptron>/api/eval/token` returns a token
- [ ] `POST <perceptron>/mcp` without a bearer → `401`
- [ ] `sh scripts/smoke.sh <perceptron>` lists tools and returns `get_menu R001`
- [ ] MCP Inspector connects with the bearer header
- [ ] Genie UI logs in, chats, previews, places an order, and the tracking card advances
- [ ] Voice button joins a room and the worker answers
