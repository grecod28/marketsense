# syntax=docker/dockerfile:1

# --- Base: Node + pnpm pinned to the version in package.json -----------------
FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN npm install -g pnpm@11.25.0
WORKDIR /app

# --- Prepare: prune the monorepo down to the api and its dependencies --------
FROM base AS prepare
ARG TURBO_VERSION=2.11.14
RUN npm install -g turbo@${TURBO_VERSION}
COPY . .
# Produces /app/out/json (package manifests + pruned lockfile) and
# /app/out/full (source of api and its in-repo dependencies).
RUN turbo prune api --docker

# --- Builder: install dev deps from the pruned manifests and build -----------
FROM base AS builder
COPY --from=prepare /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=prepare /app/out/full/ .
# Optional Turborepo remote cache credentials (not persisted in the final image).
ARG TURBO_TEAM
ARG TURBO_TOKEN
RUN TURBO_TEAM="$TURBO_TEAM" TURBO_TOKEN="$TURBO_TOKEN" \
    ./node_modules/.bin/turbo run build --filter=api --ui=stream

# --- Production dependencies only -------------------------------------------
FROM base AS prod-deps
COPY --from=prepare /app/out/json/ .
RUN pnpm install --frozen-lockfile --prod

# --- Runner: compiled API + production node_modules --------------------------
FROM node:24-slim AS runner
ENV NODE_ENV=production
ENV PORT=3001
WORKDIR /app
RUN chown node:node /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=prod-deps --chown=node:node /app/packages/database/node_modules ./packages/database/node_modules
COPY --from=builder --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=node:node /app/apps/api/dist ./apps/api/dist
# apps/api/node_modules/@repo/database is a workspace symlink, so the database
# package has to keep the same relative path: manifest + compiled output.
COPY --from=builder --chown=node:node /app/packages/database/package.json ./packages/database/package.json
COPY --from=builder --chown=node:node /app/packages/database/dist ./packages/database/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
