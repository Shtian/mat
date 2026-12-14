# syntax=docker/dockerfile:1
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY tsconfig.json ./
COPY src ./src
COPY public ./public
RUN bun build src/client/app.ts --outfile public/build/app.js --minify --target browser

FROM oven/bun:1-slim
WORKDIR /app
ARG VERSION=dev
ARG SOURCE_COMMIT=unknown
LABEL org.opencontainers.image.source="https://github.com/Shtian/mat" \
  org.opencontainers.image.version="$VERSION" \
  org.opencontainers.image.revision="$SOURCE_COMMIT"
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3000 \
  DATABASE_URL=sqlite:/data/mat.db
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY package.json tsconfig.json ./
COPY src ./src
# A new volume mounted at /data takes this ownership, so the app can create its database there.
RUN mkdir /data && chown bun:bun /data
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["bun", "src/server.ts"]
