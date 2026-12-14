# Mat

A personal recipe collection at https://mat.shtian.info, reachable only over Tailscale. The site is for reading and cooking; agents add, edit and search recipes through a JSON API.

- Search across titles, ingredients, tags and steps (Norwegian letters are folded, so `rodbet` finds `rødbet`).
- Recipe page: keep the screen on (Screen Wake Lock), scale servings, check off ingredients, flag the step you're on (remembered for 12 hours), tap durations in steps to start timers, print.
- Agent API at `/api` (also `/llms.txt`), with an installable agent skill in [`skills/mat`](skills/mat/SKILL.md).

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

## Deploy (Coolify on v10-shtian)

Pushing to `main` runs the tests (SQLite and Postgres) and pushes `ghcr.io/shtian/mat:latest` and `:sha-<commit>`. A systemd timer on the VM polls the `:latest` digest and asks Coolify to redeploy, the same pattern as inflation-station.

One-time setup:

1. **Make the image public.** After the first push, open the `mat` package under the GitHub repo's Packages and set its visibility to public, so Coolify and the poller can pull without credentials.
2. **Create the app.** In Coolify, add a **Docker Image** resource with `ghcr.io/shtian/mat:latest`, port `3000`.
3. **Storage.** Add a persistent volume mounted at `/data`. Keep 1 replica (SQLite has one writer).
4. **Environment.** Set `PUBLIC_URL=https://mat.shtian.info`. Optionally `MAT_API_TOKEN`. Later, `DATABASE_URL=postgres://...` after copying the data.
5. **Domain.** Set the domain to `https://mat.shtian.info`, the same way the inflation-station app is set up, so Traefik gets the Let's Encrypt certificate through Cloudflare. In Cloudflare, add `mat` with the same kind of record the inflation-station hostname uses (a DNS-only record pointing at the VM's Tailscale address keeps it tailnet-only).
6. **Health check.** Under Configuration → Healthcheck, choose *Container command*: `bun -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`. Coolify ignores the image `HEALTHCHECK` for Docker Image resources; with its own check enabled, a broken release never replaces a working one. Leave host port mapping and a fixed container name off, or Coolify skips the rolling update.
7. **Deploy poller.** On the VM, as root, from a checkout of this repo:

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

**Backups:** `GET /api/export` returns every recipe as JSON. The SQLite file lives in the `/data` volume.
