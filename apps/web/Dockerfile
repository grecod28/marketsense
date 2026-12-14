# syntax=docker/dockerfile:1

# --- Base: Node + pnpm pinned to the version in package.json -----------------
FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN npm install -g pnpm@11.25.0
WORKDIR /app

# --- Prepare: prune the monorepo down to the web app and its dependencies ----
FROM base AS prepare
ARG TURBO_VERSION=2.11.14
RUN npm install -g turbo@${TURBO_VERSION}
COPY . .
# Produces /app/out/json (package manifests + pruned lockfile) and
# /app/out/full (source of web and its in-repo dependencies).
RUN turbo prune web --docker

# --- Builder: install from the pruned manifests, then build with Turborepo ---
FROM base AS builder
COPY --from=prepare /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=prepare /app/out/full/ .
# Optional Turborepo remote cache credentials (not persisted in the final image).
ARG TURBO_TEAM
ARG TURBO_TOKEN
RUN TURBO_TEAM="$TURBO_TEAM" TURBO_TOKEN="$TURBO_TOKEN" \
    ./node_modules/.bin/turbo run build --filter=web --ui=stream

# --- Runner: only the standalone server output -------------------------------
FROM node:24-slim AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app
RUN chown node:node /app
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
