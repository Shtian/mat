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
# Shown at the foot of the front page. Last, so a new commit doesn't invalidate the layers above.
ARG SOURCE_COMMIT_TIME=
# Own names: Coolify sets SOURCE_COMMIT at runtime, which would override ours.
ENV MAT_COMMIT=$SOURCE_COMMIT \
  MAT_COMMIT_TIME=$SOURCE_COMMIT_TIME
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["bun", "src/healthcheck.ts"]
CMD ["bun", "src/server.ts"]
