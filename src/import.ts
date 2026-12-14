import type { RecipeInput } from "./recipe";

// Reads the schema.org Recipe that most recipe sites embed as JSON-LD and
// turns it into a draft in our own format. Sites without it are left to the
// agent, which can read the page itself and POST a recipe.

export class ImportError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function clean(s: unknown): string {
  if (typeof s !== "string") return "";
  return decodeEntities(s.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

type Json = Record<string, unknown>;

function isRecipe(node: unknown): node is Json {
  if (!node || typeof node !== "object") return false;
  const t = (node as Json)["@type"];
  return t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"));
}

function findRecipe(node: unknown): Json | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n);
      if (r) return r;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  if (isRecipe(node)) return node;
  const obj = node as Json;
  for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement"]) {
    if (obj[key]) {
      const r = findRecipe(obj[key]);
      if (r) return r;
    }
  }
  return null;
}

/** ISO 8601 duration ("PT1H30M") to minutes. */
export function isoMinutes(v: unknown): number | undefined {
  if (typeof v !== "string") return undefined;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!m) return undefined;
  const min = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60;
  return min > 0 ? Math.round(min) : undefined;
}

function parseYield(v: unknown): { servings?: number; servingsUnit?: string } {
  const values = Array.isArray(v) ? v : [v];
  for (const value of values) {
    if (typeof value === "number" && value > 0) return { servings: value };
    if (typeof value === "string") {
      const m = value.match(/(\d+(?:[.,]\d+)?)\s*(.*)/);
      if (m) {
        const unit = clean(m[2]).replace(/^\(|\)$/g, "").toLowerCase();
        return { servings: Number((m[1] as string).replace(",", ".")), servingsUnit: unit || undefined };
      }
    }
  }
  return {};
}

function instructions(v: unknown): Array<{ section?: string; items: string[] }> {
  if (typeof v === "string") {
    const items = v
      .replace(/<\/(p|li)>|<br\s*\/?>/gi, "\n")
      .split(/\n+/)
      .map(clean)
      .filter(Boolean);
    return items.length ? [{ items }] : [];
  }
  if (!Array.isArray(v)) return [];
  const groups: Array<{ section?: string; items: string[] }> = [];
  let loose: string[] = [];
  const flush = () => {
    if (loose.length) groups.push({ items: loose });
    loose = [];
  };
  for (const item of v) {
    if (typeof item === "string") {
      const t = clean(item);
      if (t) loose.push(t);
    } else if (item && typeof item === "object") {
      const o = item as Json;
      if (o["@type"] === "HowToSection" || Array.isArray(o.itemListElement)) {
        flush();
        const inner = instructions(o.itemListElement).flatMap((g) => g.items);
        if (inner.length) groups.push({ section: clean(o.name) || undefined, items: inner });
      } else {
        const t = clean(o.text ?? o.name);
        if (t) loose.push(t);
      }
    }
  }
  flush();
  return groups;
}

function imageUrl(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return imageUrl(v[0]);
  if (v && typeof v === "object") return imageUrl((v as Json).url ?? (v as Json).contentUrl);
  return undefined;
}

function names(v: unknown): string | undefined {
  if (typeof v === "string") return clean(v) || undefined;
  if (Array.isArray(v)) return names(v[0]);
  if (v && typeof v === "object") return names((v as Json).name);
  return undefined;
}

function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(list);
  if (typeof v === "string") return v.split(",").map(clean).filter(Boolean);
  return [];
}

export function recipeFromHtml(html: string, pageUrl: string): RecipeInput {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let recipe: Json | null = null;
  for (const b of blocks) {
    try {
      recipe = findRecipe(JSON.parse((b[1] as string).trim()));
    } catch {
      // Some sites ship broken JSON-LD; try the next block.
    }
    if (recipe) break;
  }
  if (!recipe) {
    throw new ImportError(
      "Fant ingen schema.org Recipe på siden. Les siden selv og send oppskriften til POST /api/recipes.",
      422,
    );
  }

  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  const ingredients = list(recipe.recipeIngredient ?? recipe.ingredients).map(clean).filter(Boolean);
  const tags = [...list(recipe.recipeCategory), ...list(recipe.recipeCuisine), ...list(recipe.keywords)];
  const prep = isoMinutes(recipe.prepTime);
  const cook = isoMinutes(recipe.cookTime);
  const total = isoMinutes(recipe.totalTime);
  const image = imageUrl(recipe.image);
  const lang = typeof recipe.inLanguage === "string" ? recipe.inLanguage.slice(0, 2) : undefined;

  return {
    title: clean(recipe.name) || host,
    description: clean(recipe.description) || undefined,
    ...parseYield(recipe.recipeYield),
    times: prep || cook || total ? { prep, cook, total } : undefined,
    ingredients: ingredients.length ? [{ items: ingredients }] : [],
    steps: instructions(recipe.recipeInstructions),
    tags: tags.map((t) => t.toLowerCase()).filter((t, i, a) => t.length <= 40 && a.indexOf(t) === i).slice(0, 8),
    source: { url: pageUrl, name: host },
    language: lang,
    image: image ? new URL(image, pageUrl).toString() : undefined,
  };
}

const UA = "Mozilla/5.0 (compatible; mat-recipe-importer/1.0)";

export async function fetchRecipe(url: string): Promise<RecipeInput> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new ImportError(`Kunne ikke hente ${url}: ${(e as Error).message}`, 502);
  }
  if (!res.ok) throw new ImportError(`${url} svarte ${res.status}`, 502);
  return recipeFromHtml(await res.text(), res.url || url);
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function fetchImage(url: string): Promise<{ contentType: string; bytes: Uint8Array }> {
  const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new ImportError(`Bildet svarte ${res.status}: ${url}`, 502);
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
  if (!contentType.startsWith("image/")) throw new ImportError(`Ikke et bilde (${contentType}): ${url}`, 422);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new ImportError("Bildet er større enn 10 MB", 413);
  return { contentType, bytes };
}
