import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createApp } from "./app";
import { buildInfoFromEnv } from "./build-info";
import { openStore } from "./db";

const databaseUrl = process.env.DATABASE_URL ?? "sqlite:./data/mat.db";
if (databaseUrl.startsWith("sqlite:") && !databaseUrl.includes(":memory:")) {
  mkdirSync(dirname(databaseUrl.slice("sqlite:".length)), { recursive: true });
}

const store = await openStore(databaseUrl);

// Changes whenever the stylesheet or browser script changes, for cache busting.
async function hashAssets(): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha1");
  for (const f of ["public/style.css", "public/build/app.js"]) {
    const file = Bun.file(f);
    if (await file.exists()) hasher.update(await file.arrayBuffer());
  }
  return hasher.digest("hex").slice(0, 10);
}

const app = createApp({
  store,
  apiToken: process.env.MAT_API_TOKEN || undefined,
  publicUrl: process.env.PUBLIC_URL || undefined,
  assetVersion: await hashAssets(),
  build: buildInfoFromEnv(),
});

const port = Number(process.env.PORT ?? 3000);
const server = Bun.serve({ port, hostname: process.env.HOST ?? "0.0.0.0", fetch: app.fetch });
console.log(`Mat listening on http://localhost:${server.port} (${databaseUrl.split(":")[0]})`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    server.stop();
    await store.close();
    process.exit(0);
  });
}
