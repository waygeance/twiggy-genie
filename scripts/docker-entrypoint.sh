#!/bin/sh
# Container entrypoint. SERVICE picks what this container runs:
#   all (default) - commerce + perceptron in ONE process behind a single-port proxy on $PORT (Render free tier)
#   commerce | perceptron - one app on its own port
#   voice - the LiveKit voice worker (connects out; needs no public port)
# SEED_ON_START=true seeds first (idempotent); default off so cold starts stay fast. Seed once with `pnpm seed`.
set -e
cd /app
if [ "${SEED_ON_START:-false}" = "true" ]; then
  pnpm seed || echo "seed failed (continuing)"
fi
case "${SERVICE:-all}" in
  all)        exec node apps/deployment/dist/all-in-one.js ;;
  commerce)   exec node apps/commerce/dist/index.js ;;
  perceptron) exec node apps/perceptron/dist/index.js ;;
  voice)      cd apps/perceptron && exec ./node_modules/.bin/tsx src/voice/agent.ts start ;;
  *) echo "Unknown SERVICE=$SERVICE"; exit 1 ;;
esac
