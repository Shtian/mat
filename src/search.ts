import type { Recipe } from "./recipe";

// In-app search. The collection is small (hundreds of recipes), so scoring
// every recipe in memory is fast and behaves the same on SQLite and Postgres.

export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function tokens(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
}

type Field = { words: string[]; text: string; weight: number };

function fields(r: Recipe): Field[] {
  const mk = (text: string, weight: number): Field => ({ words: tokens(text), text: fold(text), weight });
  return [
    mk(r.title, 10),
    mk((r.tags ?? []).join(" "), 6),
    mk(r.ingredients.flatMap((g) => g.items).join(" "), 3),
    mk(r.description ?? "", 2),
    mk([r.source?.name ?? "", r.notes ?? "", ...r.steps.flatMap((g) => g.items)].join(" "), 1),
  ];
}

function scoreToken(token: string, fs: Field[]): number {
  let best = 0;
  for (const f of fs) {
    let s = 0;
    if (f.words.includes(token)) s = f.weight * 3;
    else if (f.words.some((w) => w.startsWith(token))) s = f.weight * 2;
    // Compound words: "linser" inside "linsesuppe".
    else if (token.length >= 3 && f.text.includes(token)) s = f.weight;
    if (s > best) best = s;
  }
  return best;
}

/** Recipes matching every query word, best first. An empty query returns all. */
export function search(recipes: Recipe[], query: string): Recipe[] {
  const q = tokens(query);
  if (q.length === 0) return recipes;
  const scored: Array<[Recipe, number]> = [];
  for (const r of recipes) {
    const fs = fields(r);
    let total = 0;
    let all = true;
    for (const t of q) {
      const s = scoreToken(t, fs);
      if (s === 0) {
        all = false;
        break;
      }
      total += s;
    }
    if (all) scored.push([r, total]);
  }
  scored.sort((a, b) => b[1] - a[1] || a[0].title.localeCompare(b[0].title, "nb"));
  return scored.map(([r]) => r);
}
