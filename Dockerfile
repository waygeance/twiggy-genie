# One image for every Twiggy backend process. SERVICE=commerce|perceptron|voice|all picks what runs.
FROM node:22-bookworm-slim
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true NODE_ENV=production
RUN corepack enable && apt-get update && apt-get install -y --no-install-recommends ca-certificates python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
# genie-ui is deployed as a static site separately; skip it here to keep the image small.
RUN pnpm install --prod=false --filter '!genie-ui...' \
  && npm i -g pm2@6 \
  && pnpm exec turbo run build --filter='!genie-ui'
RUN chmod +x scripts/*.sh
EXPOSE 4020 4030
CMD ["sh", "scripts/docker-entrypoint.sh"]
