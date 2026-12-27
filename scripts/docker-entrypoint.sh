#!/bin/sh
# Container entrypoint. SERVICE picks what this container runs: commerce | perceptron | voice | all.
# "all" runs commerce + perceptron (+ voice worker if LIVEKIT_URL is set) under pm2-runtime in one container.
set -e
cd /app
if [ "${SEED_ON_START:-true}" = "true" ] && [ "$SERVICE" != "voice" ]; then
  pnpm seed || echo "seed failed (continuing)"
fi
case "${SERVICE:-all}" in
  commerce)   exec node apps/commerce/dist/index.js ;;
  perceptron) exec node apps/perceptron/dist/index.js ;;
  voice)      cd apps/perceptron && exec ./node_modules/.bin/tsx src/voice/agent.ts start ;;
  all)
    ONLY="twiggy-commerce,twiggy-perceptron"
    [ -n "$LIVEKIT_URL" ] && ONLY="$ONLY,twiggy-voice-worker"
    exec pm2-runtime ecosystem.config.cjs --only "$ONLY" ;;
  *) echo "Unknown SERVICE=$SERVICE"; exit 1 ;;
esac
