// Plain-text versions of a recipe, for sending to people who can't reach the
// site and for pasting into a shopping list. Shared with the browser bundle.

import { type ParsedIngredient, parseIngredient, scaleIngredient } from "./quantity";
import type { Group } from "./recipe";

/** The parts of a recipe that leave the site. The site's own URL and the cooking log stay out. */
export type ShareRecipe = {
  title: string;
  description?: string;
  /** Total time, already formatted. */
  time?: string;
  servings?: number;
  servingsUnit?: string;
  ingredients: Group[];
  steps: Group[];
  notes?: string;
  /** Name and public URL of the original, when there is one. */
  source?: string;
  decimal: string;
};

export function formatServings(n: number, unit?: string): string {
  // Scaling back and forth leaves noise like 14,999999999999998.
  const value = Number(n.toFixed(2));
  return `${String(value).replace(".", ",")} ${unit || (value === 1 ? "porsjon" : "porsjoner")}`;
}

/** English recipes write 1.5, Norwegian ones 1,5. */
export function decimalFor(language?: string): string {
  return language && !["nb", "no", "nn"].includes(language) ? "." : ",";
}

function ingredientText(p: ParsedIngredient, factor: number, decimal: string): string {
  if (p.qty === null) return p.name;
  return [scaleIngredient(p, factor, decimal), p.unit, p.name].filter(Boolean).join(" ");
}

/** What the front page needs to build the week's shopping list. */
export type WeekRecipe = Pick<ShareRecipe, "servings" | "ingredients" | "decimal"> & { id: number };

export type ShoppingPart = {
  recipe: Pick<ShareRecipe, "ingredients" | "decimal">;
  factor: number;
  /** Ingredients to leave out, as indexes across all groups. */
  skip: number[];
};

/**
 * One ingredient per line, so notes and to-do apps split it into items. Lines
 * with the same unit and name are added together; "løk" and "løk, finhakket" stay apart.
 */
export function shoppingList(parts: ShoppingPart[]): string[] {
  const lines = new Map<string, { p: ParsedIngredient; decimal: string }>();
  for (const { recipe, factor, skip } of parts) {
    recipe.ingredients
      .flatMap((g) => g.items)
      .forEach((line, i) => {
        if (skip.includes(i)) return;
        const p = parseIngredient(line);
        const key = JSON.stringify([p.qty === null, p.unit.toLowerCase(), p.name.toLowerCase()]);
        const seen = lines.get(key);
        if (p.qty === null) {
          if (!seen) lines.set(key, { p, decimal: recipe.decimal });
          return;
        }
        const qty = p.qty * factor;
        const qtyMax = p.qtyMax === null ? null : p.qtyMax * factor;
        if (!seen) {
          lines.set(key, { p: { ...p, qty, qtyMax }, decimal: recipe.decimal });
          return;
        }
        const sum = seen.p;
        if (sum.qtyMax !== null || qtyMax !== null) sum.qtyMax = (sum.qtyMax ?? sum.qty ?? 0) + (qtyMax ?? qty);
        sum.qty = (sum.qty ?? 0) + qty;
      });
  }
  return [...lines.values()].map(({ p, decimal }) => ingredientText(p, 1, decimal));
}

function yieldText(r: ShareRecipe, factor: number): string {
  if (!r.servings && factor === 1) return "";
  const scaled = r.servings
    ? formatServings(r.servings * factor, r.servingsUnit)
    : `Mengde ×${String(factor).replace(".", ",")}`;
  if (factor === 1 || !r.steps.length) return scaled;
  // Amounts inside the steps are not scaled, so say what they were written for.
  return `${scaled} (stegene er skrevet for ${r.servings ? String(r.servings).replace(".", ",") : "×1"})`;
}

export function recipeText(r: ShareRecipe, factor = 1): string {
  let step = 0;
  const groups = (list: Group[], format: (item: string) => string) =>
    list.map((g) => [...(g.section ? [`${g.section}:`] : []), ...g.items.map(format)].join("\n")).join("\n\n");

  return [
    r.title,
    r.description,
    [r.time, yieldText(r, factor)].filter(Boolean).join(" · "),
    r.ingredients.length && `INGREDIENSER\n${groups(r.ingredients, (l) => `- ${ingredientText(parseIngredient(l), factor, r.decimal)}`)}`,
    r.steps.length && `FREMGANGSMÅTE\n${groups(r.steps, (s) => `${++step}. ${s}`)}`,
    r.notes && `NOTATER\n${r.notes}`,
    r.source && `Kilde: ${r.source}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
