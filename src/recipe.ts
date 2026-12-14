import { z } from "zod";

// A group of lines under an optional heading ("Til sausen").
const group = z.object({
  section: z.string().trim().max(120).optional(),
  items: z.array(z.string().trim().min(1).max(2000)).min(1),
});

// Agents may send a flat list instead of groups.
const grouped = z
  .union([z.array(z.string()), z.array(group)])
  .transform((value): Group[] => {
    if (value.length === 0) return [];
    if (typeof value[0] === "string") {
      const items = (value as string[]).map((s) => s.trim()).filter(Boolean);
      return items.length ? [{ items }] : [];
    }
    return value as Group[];
  });

const minutes = z.number().int().min(0).max(60 * 24 * 7);

export const recipeInput = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  servings: z.number().positive().max(1000).optional(),
  servingsUnit: z.string().trim().max(40).optional(),
  times: z
    .object({ prep: minutes.optional(), cook: minutes.optional(), total: minutes.optional() })
    .optional(),
  ingredients: grouped,
  steps: grouped,
  notes: z.string().trim().max(10000).optional(),
  tags: z
    .array(z.string())
    .optional()
    .transform((tags) => normalizeTags(tags ?? [])),
  source: z
    .object({ url: z.string().url().optional(), name: z.string().trim().max(200).optional() })
    .optional(),
  language: z.string().trim().max(10).optional(),
  /** Image URL to download, or null to remove the current image. */
  image: z.string().url().nullable().optional(),
  imageAlt: z.string().trim().max(300).optional(),
});

export type Group = { section?: string; items: string[] };
export type RecipeInput = z.infer<typeof recipeInput>;

/** What is stored and returned. `image` is replaced by `imageId`. */
export type RecipeData = Omit<RecipeInput, "image"> & { imageId?: string };

export type Recipe = RecipeData & {
  id: number;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  for (const t of tags) {
    const tag = t.trim().toLowerCase().replace(/\s+/g, " ");
    if (tag && tag.length <= 40) seen.add(tag);
  }
  return [...seen].slice(0, 12);
}

/** ASCII-only slug: "Rødbetsalat med fårikål" -> "rodbetsalat-med-farikal". */
export function slugify(title: string): string {
  const s = title
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return s || "oppskrift";
}

export function totalMinutes(r: Pick<RecipeData, "times">): number | undefined {
  const t = r.times;
  if (!t) return undefined;
  if (t.total) return t.total;
  if (t.prep || t.cook) return (t.prep ?? 0) + (t.cook ?? 0);
  return undefined;
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} t ${m} min` : `${h} t`;
}

export function entryNumber(id: number): string {
  return String(id).padStart(3, "0");
}
