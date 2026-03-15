# ---- Builder stage ----
FROM node:22-slim AS builder

# Enable pnpm via corepack
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace config files first (layer caching)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tsconfig.base.json tsconfig.json ./
COPY drizzle.config.ts ./

# Copy all package.json files for dependency resolution
COPY packages/core/package.json packages/core/package.json
COPY packages/cli/package.json packages/cli/package.json
COPY packages/server/package.json packages/server/package.json
COPY packages/mcp/package.json packages/mcp/package.json
COPY packages/dashboard/package.json packages/dashboard/package.json

# Install all dependencies (including devDependencies for build)
RUN pnpm install --frozen-lockfile

# Copy all source code
COPY . .

# Build TypeScript (all packages via tsc -b)
RUN pnpm build

# Build dashboard (Vite SPA -> packages/server/public/)
RUN pnpm build:dashboard

# Generate drizzle migrations for cloud deployment
RUN pnpm db:generate

# ---- Runner stage ----
FROM node:22-slim AS runner

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace config
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy package.json files for all packages
COPY packages/core/package.json packages/core/package.json
COPY packages/cli/package.json packages/cli/package.json
COPY packages/server/package.json packages/server/package.json
COPY packages/mcp/package.json packages/mcp/package.json
COPY packages/dashboard/package.json packages/dashboard/package.json

# Copy compiled output from builder
COPY --from=builder /app/packages/core/dist/ packages/core/dist/
COPY --from=builder /app/packages/server/dist/ packages/server/dist/
COPY --from=builder /app/packages/cli/dist/ packages/cli/dist/
COPY --from=builder /app/packages/mcp/dist/ packages/mcp/dist/

# Copy dashboard build output (Vite SPA served by Hono serveStatic)
COPY --from=builder /app/packages/server/public/ packages/server/public/

# Copy drizzle migrations (needed for drizzle-kit migrate in production)
COPY --from=builder /app/drizzle/ drizzle/
COPY --from=builder /app/drizzle.config.ts drizzle.config.ts

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

ENV NODE_ENV=production
ENV TEDIFY_MODE=cloud
EXPOSE 3100

CMD ["node", "packages/server/dist/index.js"]
