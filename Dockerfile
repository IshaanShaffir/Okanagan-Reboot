# syntax=docker/dockerfile:1
# Multi-stage image for PartCycle.
#   dev    -> `docker compose up`              (next dev, hot reload)
#   runner -> `docker compose --profile prod up prod` (standalone production server)

ARG NODE_VERSION=24

# ---- base ----
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- deps: install node_modules from the lockfile ----
FROM base AS deps
# libc6-compat helps some prebuilt native binaries run on Alpine (musl)
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ---- dev: source is bind-mounted by docker-compose ----
FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]

# ---- build: production build with standalone output ----
FROM deps AS build
COPY . .
ENV NEXT_OUTPUT=standalone
# NEXT_PUBLIC_* values are inlined at build time, so the build reads .env.local
# through a BuildKit secret. It is never copied into an image layer.
RUN --mount=type=secret,id=env_local,required=false,target=/app/.env.local \
    npm run build

# ---- runner: minimal production image ----
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
