import { SQL } from "bun";
import { type Recipe, type RecipeData, slugify } from "./recipe";

// Recipes are stored as JSON documents, so SQLite and Postgres share one
// code path; only the table definitions differ.

export type Image = { contentType: string; bytes: Uint8Array };

export type Store = {
  list(): Promise<Recipe[]>;
  get(ref: string | number): Promise<Recipe | null>;
  create(data: RecipeData): Promise<Recipe>;
  update(id: number, data: RecipeData): Promise<Recipe>;
  remove(id: number): Promise<boolean>;
  putImage(image: Image): Promise<string>;
  getImage(id: string): Promise<Image | null>;
  removeImage(id: string): Promise<void>;
  /** Recipes on the week plan, oldest first. Entries added before `since` are dropped. */
  listPlan(since: string): Promise<PlanEntry[]>;
  /** Puts a recipe on the plan, or renews its date if it is already there. */
  addToPlan(recipeId: number): Promise<PlanEntry>;
  removeFromPlan(recipeId: number): Promise<boolean>;
  /** A recipe's cooking log, newest first. */
  listLog(recipeId: number): Promise<LogEntry[]>;
  addLog(recipeId: number, entry: { date: string; text: string }): Promise<LogEntry>;
  removeLog(recipeId: number, entryId: number): Promise<boolean>;
  close(): Promise<void>;
};

export type PlanEntry = { recipeId: number; addedAt: string };

/** Something learned or noted while cooking a recipe. `date` is YYYY-MM-DD. */
export type LogEntry = { id: number; recipeId: number; date: string; text: string; createdAt: string };

type LogRow = { id: number | string; recipe_id: number | string; date: string; text: string; created_at: string };

const toLogEntry = (r: LogRow): LogEntry => ({
  id: Number(r.id),
  recipeId: Number(r.recipe_id),
  date: r.date,
  text: r.text,
  createdAt: r.created_at,
});

type Row = { id: number | string; slug: string; data: string; created_at: string; updated_at: string };

function toRecipe(row: Row): Recipe {
  return {
    ...(JSON.parse(row.data) as RecipeData),
    id: Number(row.id),
    slug: row.slug,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** `sqlite:/data/mat.db`, `sqlite::memory:`, or `postgres://user:pass@host/db`. */
export async function openStore(url: string): Promise<Store> {
  const isPostgres = /^postgres(ql)?:\/\//.test(url);
  const db = isPostgres ? new SQL(url) : new SQL(url.startsWith("sqlite:") ? url : `sqlite:${url}`);

  if (isPostgres) {
    await db`CREATE TABLE IF NOT EXISTS recipes (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS images (
      id TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      bytes BYTEA NOT NULL,
      created_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS plan (
      recipe_id INTEGER PRIMARY KEY,
      added_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS cooking_log (
      id SERIAL PRIMARY KEY,
      recipe_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`;
  } else {
    await db`PRAGMA journal_mode = WAL`;
    await db`CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS images (
      id TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      bytes BLOB NOT NULL,
      created_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS plan (
      recipe_id INTEGER PRIMARY KEY,
      added_at TEXT NOT NULL
    )`;
    await db`CREATE TABLE IF NOT EXISTS cooking_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`;
  }
  await db`CREATE INDEX IF NOT EXISTS cooking_log_recipe ON cooking_log (recipe_id)`;

  async function uniqueSlug(title: string, ownId?: number): Promise<string> {
    const base = slugify(title);
    const taken = new Set(
      ((await db`SELECT id, slug FROM recipes WHERE slug = ${base} OR slug LIKE ${`${base}-%`}`) as Row[])
        .filter((r) => Number(r.id) !== ownId)
        .map((r) => r.slug),
    );
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }

  const store: Store = {
    async list() {
      const rows = (await db`SELECT * FROM recipes ORDER BY id`) as Row[];
      return rows.map(toRecipe);
    },
    async get(ref) {
      const asNumber = typeof ref === "number" ? ref : /^\d+$/.test(ref) ? Number(ref) : null;
      const rows = (
        asNumber !== null
          ? await db`SELECT * FROM recipes WHERE id = ${asNumber}`
          : await db`SELECT * FROM recipes WHERE slug = ${ref}`
      ) as Row[];
      return rows[0] ? toRecipe(rows[0]) : null;
    },
    async create(data) {
      const now = new Date().toISOString();
      const slug = await uniqueSlug(data.title);
      const rows = (await db`INSERT INTO recipes (slug, data, created_at, updated_at)
        VALUES (${slug}, ${JSON.stringify(data)}, ${now}, ${now}) RETURNING *`) as Row[];
      return toRecipe(rows[0] as Row);
    },
    async update(id, data) {
      const now = new Date().toISOString();
      const slug = await uniqueSlug(data.title, id);
      const rows = (await db`UPDATE recipes SET slug = ${slug}, data = ${JSON.stringify(data)}, updated_at = ${now}
        WHERE id = ${id} RETURNING *`) as Row[];
      if (!rows[0]) throw new Error(`Recipe ${id} not found`);
      return toRecipe(rows[0]);
    },
    async remove(id) {
      const rows = (await db`DELETE FROM recipes WHERE id = ${id} RETURNING data`) as Array<{ data: string }>;
      await db`DELETE FROM plan WHERE recipe_id = ${id}`;
      await db`DELETE FROM cooking_log WHERE recipe_id = ${id}`;
      return rows.length > 0;
    },
    async putImage(image) {
      const id = crypto.randomUUID().replace(/-/g, "");
      await db`INSERT INTO images (id, content_type, bytes, created_at)
        VALUES (${id}, ${image.contentType}, ${image.bytes}, ${new Date().toISOString()})`;
      return id;
    },
    async getImage(id) {
      const rows = (await db`SELECT content_type, bytes FROM images WHERE id = ${id}`) as Array<{
        content_type: string;
        bytes: Uint8Array;
      }>;
      const row = rows[0];
      return row ? { contentType: row.content_type, bytes: new Uint8Array(row.bytes) } : null;
    },
    async removeImage(id) {
      await db`DELETE FROM images WHERE id = ${id}`;
    },
    async listPlan(since) {
      await db`DELETE FROM plan WHERE added_at < ${since}`;
      const rows = (await db`SELECT recipe_id, added_at FROM plan ORDER BY added_at, recipe_id`) as Array<{
        recipe_id: number | string;
        added_at: string;
      }>;
      return rows.map((r) => ({ recipeId: Number(r.recipe_id), addedAt: r.added_at }));
    },
    async addToPlan(recipeId) {
      const addedAt = new Date().toISOString();
      await db`INSERT INTO plan (recipe_id, added_at) VALUES (${recipeId}, ${addedAt})
        ON CONFLICT (recipe_id) DO UPDATE SET added_at = ${addedAt}`;
      return { recipeId, addedAt };
    },
    async removeFromPlan(recipeId) {
      const rows = (await db`DELETE FROM plan WHERE recipe_id = ${recipeId} RETURNING recipe_id`) as unknown[];
      return rows.length > 0;
    },
    async listLog(recipeId) {
      const rows = (await db`SELECT * FROM cooking_log WHERE recipe_id = ${recipeId}
        ORDER BY date DESC, id DESC`) as LogRow[];
      return rows.map(toLogEntry);
    },
    async addLog(recipeId, { date, text }) {
      const rows = (await db`INSERT INTO cooking_log (recipe_id, date, text, created_at)
        VALUES (${recipeId}, ${date}, ${text}, ${new Date().toISOString()}) RETURNING *`) as LogRow[];
      return toLogEntry(rows[0] as LogRow);
    },
    async removeLog(recipeId, entryId) {
      const rows = (await db`DELETE FROM cooking_log WHERE id = ${entryId} AND recipe_id = ${recipeId}
        RETURNING id`) as unknown[];
      return rows.length > 0;
    },
    async close() {
      await db.close();
    },
  };
  return store;
}
