FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/server/package.json ./apps/server/
COPY apps/client/package.json ./apps/client/

RUN pnpm install --no-frozen-lockfile

COPY packages ./packages
COPY apps/server ./apps/server
COPY apps/client/index.html apps/client/tsconfig.json apps/client/uno.config.ts apps/client/vite.config.ts ./apps/client/
COPY apps/client/src ./apps/client/src

ARG VITE_GOOGLE_MAPS_API_KEY=""
ENV VITE_GOOGLE_MAPS_API_KEY=${VITE_GOOGLE_MAPS_API_KEY}

RUN pnpm build:shared && pnpm build:server && pnpm build:client

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV PUBLIC_DIR=/app/public

RUN corepack enable

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/packages/shared/package.json ./packages/shared/
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/server/package.json ./apps/server/
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/client/dist ./public

RUN pnpm install --prod --no-frozen-lockfile --filter @travelme/server...

EXPOSE 3001

CMD ["node", "apps/server/dist/index.js"]
