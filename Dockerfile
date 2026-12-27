# One image for every Twiggy backend process. SERVICE=all (default) | commerce | perceptron | voice.
# SERVICE=all serves commerce REST + MCP + Genie on a single $PORT (see apps/deployment/src/all-in-one.ts).
FROM node:22-bookworm-slim
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable && apt-get update && apt-get install -y --no-install-recommends ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
# genie-ui is deployed separately (Vercel) and excluded by .dockerignore, so build the backend packages explicitly.
RUN pnpm install --no-frozen-lockfile \
  && pnpm --filter @twiggy/models build && pnpm --filter @twiggy/lib build && pnpm --filter @twiggy/utils build \
  && pnpm --filter commerce build && pnpm --filter perceptron build && pnpm --filter deployment build
ENV NODE_ENV=production SERVICE=all PORT=10000 NODE_OPTIONS=--max-old-space-size=384
EXPOSE 10000
CMD ["sh", "scripts/docker-entrypoint.sh"]
