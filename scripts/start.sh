#!/bin/sh
# Runs every Twiggy app and worker. Production installs, builds, seeds (idempotent), then restarts everything
# under pm2 (the deploy listener is left running); anything else runs them directly with turbo.
# Each production step prints a start and done line so a hang shows which step it is in.
set -e
cd "$(dirname "$0")/.."
if [ "$NODE_ENV" = "production" ]; then
  echo "[1/4] pnpm install..."
  pnpm install
  echo "[1/4] install done"

  echo "[2/4] pnpm build..."
  pnpm build
  echo "[2/4] build done"

  echo "[3/4] seed (idempotent)..."
  pnpm seed
  echo "[3/4] seed done"

  echo "[4/4] pm2 restart..."
  pm2 startOrRestart ecosystem.config.cjs --only twiggy-commerce,twiggy-perceptron,twiggy-voice-worker --update-env
  echo "[4/4] pm2 restart done"
else
  pnpm exec turbo run dev workers
fi
