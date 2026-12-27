# Deployment

Twiggy's processes:

| Process | Command | Public? |
|---|---|---|
| `twiggy-commerce` | `node apps/commerce/dist/index.js` | yes (REST) |
| `twiggy-perceptron` | `node apps/perceptron/dist/index.js` | yes (`/mcp`, Genie SSE, eval/voice tokens) |
| all-in-one | `node apps/deployment/dist/all-in-one.js` | commerce + perceptron in **one** process on one `$PORT` (Render free) |
| `twiggy-voice-worker` | `pnpm workers` (`tsx src/voice/agent.ts start` in apps/perceptron) | no — connects out to LiveKit Cloud |
| `twiggy-deployment` (VM only) | `node apps/deployment/dist/webhooks/deploy-listener.js` | webhook only |
| `genie-ui` | static `apps/genie-ui/dist` | yes |

All read env from the process environment, or the root `.env` when present. MongoDB must be reachable (Atlas: allow the host's egress IPs, or `0.0.0.0/0` for Render). Always `DB_NAME=twiggy`. Seed once (idempotent): `pnpm seed`.

## Option A — Render free tier (the public demo)

Free tier limits: **no background workers, 512 MB RAM, services sleep after 15 min idle** (~50 s cold start). `render.yaml` therefore defines:

| Render service | Type | Serves |
|---|---|---|
| `twiggy-api` | free Docker web service, `SERVICE=all` | **everything on one `$PORT`**: commerce REST (`/api/auth`, `/api/profile`, `/api/restaurants`, `/api/cart`, `/api/orders`), perceptron (`/mcp`, `/api/eval/token`, `/api/genie/*`, `/api/voice/token`) and `GET /health` |
| `twiggy-genie-ui` | free static site | the web app; `VITE_API_URL` and `VITE_COMMERCE_URL` both point at `twiggy-api` |
| voice worker | **not on Render** | runs on a machine we control (below) |

**How one service serves both apps.** `apps/deployment/src/all-in-one.ts` boots commerce and perceptron inside one Node process on internal loopback ports (14020 / 14030) and runs a small streaming reverse proxy on `$PORT`: `/mcp`, `/api/eval`, `/api/genie`, `/api/voice` go to perceptron, everything else to commerce, and `/health` is answered by the proxy itself. One process means one Mongo connection, **one order simulator** (started by commerce), and one shared `orderEvents` emitter, so Genie's live order-tracking SSE sees every status change. Responses are piped, not buffered, so SSE and MCP streams work. The heap is capped at 384 MB (`NODE_OPTIONS`) to stay inside 512 MB. No code in the other apps had to change.

Steps:

1. Seed the database once from any machine with the root `.env`: `pnpm seed`. The container doesn't seed on boot (keeps cold starts short); `SEED_ON_START=true` turns that on.
2. Atlas → Network Access: allow `0.0.0.0/0` (Render free egress IPs aren't fixed).
3. Render → **New → Blueprint** → select the repo; Render reads `render.yaml`.
4. Fill the `sync: false` secrets: `DB_URL`, `JWT_SECRET` (**same value as the voice-worker machine's `.env`**), `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.
5. Apply. If Render assigns different hostnames than `twiggy-api.onrender.com` / `twiggy-genie-ui.onrender.com`, update `VITE_API_URL`, `VITE_COMMERCE_URL` and `GENIE_UI_URL`, then redeploy.
6. Check: `sh scripts/smoke.sh https://twiggy-api.onrender.com` (token → MCP initialize → tools/list → search → `get_menu R001` → 401 without bearer).

Same thing locally: `PORT=10000 pnpm --filter deployment start:all` after `pnpm build`, or `docker build -t twiggy . && docker run --env-file .env -p 10000:10000 twiggy`.

### Keep-warm ping (so graders never hit a cold start)

A free web service sleeps after 15 minutes without traffic, and the first request after that waits ~50 s while it boots — long enough for MCP clients to time out. Keep it awake with a free external cron:

1. Sign up at **https://cron-job.org** (free).
2. *Create cronjob* → URL `https://twiggy-api.onrender.com/health`, schedule **every 10 minutes**, method GET; turn on failure notifications.
3. Save, then *Run now* once and confirm it returns `{"ok":true,...}`.

`/health` is answered by the proxy without touching the database, so the ping is nearly free. One always-on free service fits in Render's 750 free instance-hours a month. Before a demo or grading window, open `/health` once by hand to be sure it's awake.

### Voice worker (runs on our machine, not on Render)

The LiveKit voice worker can't run on Render free (no background workers; audio models need more than 512 MB). It needs **no public URL**: it connects *out* to LiveKit Cloud and waits for rooms. Run it on any machine we control with the root `.env` (same `DB_URL`, `DB_NAME`, `JWT_SECRET`, `LIVEKIT_*` as Render, plus `SARVAM_API_KEY` and `CLOUDFLARE_*`):

```sh
pnpm install && pnpm build
pnpm workers                      # foreground
# or keep it running: pm2 start ecosystem.config.cjs --only twiggy-voice-worker
```

Public-demo voice flow: the browser gets a room token from `twiggy-api` (`POST /api/voice/token`) → joins the LiveKit room → LiveKit dispatches the job to our worker → Sarvam STT (Hinglish) → Genie tools (same guardrails, same DB) → Sarvam TTS. **Voice in the public demo works while that worker is running**; if it's off, the room connects but nobody answers. Chat, MCP and REST don't depend on it.

## Option B — Docker (any container host: Fly, Railway, Cloud Run, a VM)

One image; `SERVICE` picks the process:

```sh
docker build -t twiggy .
docker run --env-file .env -p 10000:10000 twiggy                                  # SERVICE=all: one port
docker run --env-file .env -e SERVICE=commerce   -e COMMERCE_PORT=4020   -p 4020:4020 twiggy
docker run --env-file .env -e SERVICE=perceptron -e PERCEPTRON_PORT=4030 -p 4030:4030 twiggy
docker run --env-file .env -e SERVICE=voice twiggy
```

The UI isn't in the image: build it with `VITE_API_URL=... VITE_COMMERCE_URL=... pnpm --filter genie-ui build` and serve `apps/genie-ui/dist` from any static host with SPA fallback to `index.html`.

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

**Webhook**: GitHub repo → Settings → Webhooks → Payload URL `https://<vm>/api/v1/webhooks/deployment`, content type `application/json`, secret = `DEPLOY_WEBHOOK_SECRET`, *push* events. The listener verifies `X-Hub-Signature-256` (HMAC-SHA256, constant time), accepts only pushes to `DEPLOY_BRANCH` (default `main`) of `DEPLOY_REPO` (default `waygeance/twiggy-genie`), runs `git pull --ff-only && sh scripts/start.sh`, and rejects overlapping deploys with `503`. `GET /` reports health.

Put nginx/Caddy in front for TLS (e.g. `api.` → 4030, `commerce.` → 4020) and disable proxy buffering on SSE paths (`proxy_buffering off;`).

## Post-deploy checklist

- [ ] `GET <api>/health` returns `{"ok":true}` and the cron-job.org ping is green
- [ ] `POST <api>/api/eval/token` returns a token
- [ ] `POST <api>/mcp` without a bearer → `401`
- [ ] `sh scripts/smoke.sh <api>` lists tools and returns `get_menu R001`
- [ ] MCP Inspector connects with the bearer header
- [ ] Genie UI logs in, chats, previews, places an order, and the tracking card advances
- [ ] Voice worker running on our machine; voice button gets an answer
