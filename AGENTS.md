# AGENTS.md

Mat is a personal recipe site: Bun + Hono server-rendered JSX, `Bun.SQL` on SQLite or Postgres, deployed as a Docker image to Coolify. See README.md and PRODUCT.md.

- Package manager and runtime: `bun`. Validate with `bun run typecheck` then `bun test`.
- UI copy is Norwegian bokmål. Recipe content keeps its own language.
- The site has no editing UI by design; recipe changes go through the API (`src/app.tsx`, documented for agents in `src/api-doc.ts`). Keep `src/api-doc.ts` and `skills/mat/SKILL.md` in step with API changes.
- Storage code must work on both SQLite and Postgres (`src/db.ts`). Run the API tests against Postgres with `TEST_POSTGRES_URL` when touching it.
- `src/quantity.ts`, `src/share.ts`, `src/timers.ts` and `src/icon-paths.ts` are shared with the browser bundle (`src/client/app.ts`); keep them free of server imports.
- Design: follow DESIGN.md and the direction contract in `.impeccable/surfaces/src-views.md`. The owner rejects eyebrows/kickers, coloured side bars or border-left accents, pulsing outlines and repeated filler terms. Use the impeccable skill (`.agents/skills/impeccable`) for design work and reviews.
