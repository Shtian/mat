# Mat

A personal recipe collection at https://mat.shtian.info, reachable only over Tailscale. The site is for reading and cooking; agents add, edit and search recipes through a JSON API.

- Search across titles, ingredients, tags and steps (Norwegian letters are folded, so `rodbet` finds `rødbet`).
- Week plan: mark a recipe "Skal lages denne uka" on its page, or ask an agent to, and it shows under «Denne uka» at the top of the front page for 7 days.
- Cooking log: tell an agent what you learned while cooking a recipe ("neste gang: mer sitron") and it is saved as a dated entry under «Historikk» on the recipe page, newest first.
- Recipe page: keep the screen on (Screen Wake Lock), scale servings, check off ingredients, flag the step you're on (remembered for 12 hours), tap durations in steps to start timers, print.
- Share: «Del oppskriften» sends the whole recipe as plain text through the phone's share sheet (on a computer it copies the text), so people outside the tailnet can read it. «Kopier handleliste» copies the ingredients you haven't ticked off, one per line. Under «Denne uka» on the front page it does the same for every planned recipe and adds up identical lines. All of them use the servings chosen on the recipe page.
- Agent API at `/api` (also `/llms.txt`), an MCP server at `/mcp`, and an installable agent skill in [`skills/mat`](skills/mat/SKILL.md).

Stack: Bun, Hono (server-rendered JSX), `Bun.SQL` on SQLite or Postgres, Schibsted Grotesk (OFL, self-hosted).

## Develop

```sh
bun install
bun run dev                 # http://localhost:3000, database in ./data/mat.db
bun scripts/seed.ts         # adds four example recipes
bun test                    # add TEST_POSTGRES_URL=postgres://... to also run the API tests on Postgres
bun run typecheck
```

## Configuration

| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | `sqlite:./data/mat.db` (image: `sqlite:/data/mat.db`) | `sqlite:<path>` or `postgres://user:pass@host/db`. Tables are created on start. |
| `MAT_API_TOKEN` | unset | When set, API writes need `Authorization: Bearer <token>`. Reads stay open. |
| `PUBLIC_URL` | request origin | Base for the `url` fields in API responses, e.g. `https://mat.shtian.info`. |
| `PORT` | `3000` | |

Recipes are stored as JSON documents and search runs in the app, so SQLite and Postgres behave the same. To move from SQLite to Postgres, copy the data into the empty Postgres database, then switch `DATABASE_URL`:

```sh
bun scripts/copy-db.ts sqlite:/data/mat.db postgres://user:pass@host/mat
```

## Agent skill

The skill tells an agent how to import from a URL, photo or text, edit, and search. Install it by linking it into the agent's skills folder:

```sh
ln -s "$PWD/skills/mat" ~/.claude/skills/mat
ln -s "$PWD/skills/mat" ~/.agents/skills/mat
```

If you set `MAT_API_TOKEN` on the server, export the same value as `MAT_API_TOKEN` where your agents run.

## MCP server

`POST /mcp` speaks MCP over Streamable HTTP (stateless, JSON responses). Tools: `search_recipes`, `get_recipe`, `list_tags`, `import_recipe`, `create_recipe`, `update_recipe`, `patch_recipe`, `set_recipe_image`, `get_plan`, `add_to_plan`, `remove_from_plan`, `get_log`, `add_log_entry`, `remove_log_entry`. Each one calls the HTTP API, so validation and image handling are the same. The server's `instructions` carry the workflows and format rules.

When `MAT_API_TOKEN` is set, every MCP request needs it: as `Authorization: Bearer <token>`, or in the URL as `/mcp/<token>` for clients that only take a URL.

**Grok Bot:** turn on its Tailscale plugin (Connect apps → Your plugins → Tailscale), then add a custom connector with the URL `https://mat.shtian.info/mcp/<token>`. Grok Bot joins the tailnet untagged with the owner's access; tag it and limit it to `v10-shtian:443` in the tailnet policy.

## Deploy (Coolify on v10-shtian)

Pushing to `main` runs the tests (SQLite and Postgres) and pushes `ghcr.io/shtian/mat:latest` and `:sha-<commit>`. A systemd timer on the VM polls the `:latest` digest and asks Coolify to redeploy, the same pattern as inflation-station.

The image carries its commit and commit time (`MAT_COMMIT`, `MAT_COMMIT_TIME`; not `SOURCE_COMMIT`, which Coolify overrides at runtime). The front page shows them at the foot, linked to the commit on GitHub, and `/api/health` returns them with the server's start time.

One-time setup:

The image is public (it inherits the public repo's visibility), so Coolify and the poller pull it without credentials.

1. **Create the app.** In Coolify, add a **Docker Image** resource with `ghcr.io/shtian/mat:latest`, port `3000`.
2. **Database.** Production uses Postgres: set `DATABASE_URL=postgres://...` (URL-encode special characters in the password). The app creates its tables on start and stores images in the database, so no volume is needed. Without `DATABASE_URL` it falls back to SQLite in `/data`, which then needs a persistent volume and 1 replica.
3. **Environment.** Set `PUBLIC_URL=https://mat.shtian.info` and `MAT_API_TOKEN` (agents need the same token for writes).
4. **Domain.** Set the domain to `https://mat.shtian.info`, the same way the inflation-station app is set up, so Traefik gets the Let's Encrypt certificate through Cloudflare. In Cloudflare, add `mat` with the same kind of record the inflation-station hostname uses (a DNS-only record pointing at the VM's Tailscale address keeps it tailnet-only).
5. **Health check.** Under Configuration → Healthcheck, choose *Container command*: `bun src/healthcheck.ts` (the field rejects quotes, so the check lives in a file). Coolify ignores the image `HEALTHCHECK` for Docker Image resources; with its own check enabled, a broken release never replaces a working one. Leave host port mapping and a fixed container name off, or Coolify skips the rolling update.
6. **Deploy poller.** On the VM as root (Coolify → Servers → localhost → Terminal works), either run the installer, which reuses the inflation-station poller's token:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/Shtian/mat/main/scripts/coolify/install-poller.sh | bash
   ```

   or do it by hand from a checkout of this repo:

   ```sh
   install -m 755 scripts/coolify/deploy-poller.sh /usr/local/bin/mat-deploy-poller
   install -m 644 scripts/coolify/mat-deploy-poller.{service,timer} /etc/systemd/system/
   install -d -m 700 /etc/mat
   install -m 600 /dev/null /etc/mat/deploy-poller.env
   ```

   Put this in `/etc/mat/deploy-poller.env` (the inflation-station token works if it has the deploy permission):

   ```sh
   COOLIFY_TOKEN=...
   COOLIFY_APP_UUIDS=<uuid of the mat app>
   COOLIFY_URL=http://localhost:8000
   ```

   Then `systemctl daemon-reload && systemctl enable --now mat-deploy-poller.timer`, and check a run with `systemctl start mat-deploy-poller.service && journalctl -u mat-deploy-poller -n 20`. The first run only records the digest; later runs deploy when it changes.

**Rolling back:** set the Coolify app's image tag to an older `sha-<commit>` and redeploy. Set it back to `latest` once the fix is pushed.

**Backups:** `GET /api/export` returns every recipe, with its cooking log, as JSON. The database itself is backed up wherever the Postgres server is.
