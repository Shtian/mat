// Copies every recipe and image from one database to another, keeping ids,
// e.g. from the SQLite volume to a new Postgres:
//   bun scripts/copy-db.ts sqlite:/data/mat.db postgres://user:pass@host/mat
// The target must be empty.
import { SQL } from "bun";
import { openStore } from "../src/db";

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("Usage: bun scripts/copy-db.ts <from-url> <to-url>");
  process.exit(1);
}

// Creates the tables on both sides.
await (await openStore(from)).close();
await (await openStore(to)).close();

const sqlUrl = (u: string) => (/^postgres(ql)?:\/\//.test(u) || u.startsWith("sqlite:") ? u : `sqlite:${u}`);
const src = new SQL(sqlUrl(from));
const dst = new SQL(sqlUrl(to));

const [count] = (await dst`SELECT COUNT(*) AS n FROM recipes`) as Array<{ n: number }>;
if (Number(count?.n) > 0) {
  console.error("The target already has recipes. Copy into an empty database.");
  process.exit(1);
}

const images = await src`SELECT * FROM images`;
for (const img of images) await dst`INSERT INTO images ${dst(img)}`;
const recipes = await src`SELECT * FROM recipes ORDER BY id`;
for (const r of recipes) await dst`INSERT INTO recipes ${dst(r)}`;

if (/^postgres/.test(to) && recipes.length) {
  await dst`SELECT setval(pg_get_serial_sequence('recipes', 'id'), (SELECT MAX(id) FROM recipes))`;
}
console.log(`Copied ${recipes.length} recipes and ${images.length} images.`);
await src.close();
await dst.close();
