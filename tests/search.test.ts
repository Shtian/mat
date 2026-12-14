import { expect, test } from "bun:test";
import type { Recipe } from "../src/recipe";
import { search } from "../src/search";

const r = (id: number, title: string, ingredients: string[], tags: string[] = []): Recipe => ({
  id,
  slug: `r${id}`,
  title,
  ingredients: [{ items: ingredients }],
  steps: [{ items: ["Lag maten."] }],
  tags,
  createdAt: "",
  updatedAt: "",
});

const all = [
  r(1, "Linsesuppe med sitron", ["300 g røde linser", "1 sitron"], ["suppe"]),
  r(2, "Rødbetsalat", ["4 rødbeter", "fetaost"], ["salat"]),
  r(3, "Kyllinggryte", ["600 g kylling", "1 boks kokosmelk"], ["middag"]),
];

test("matches titles, ingredients and tags", () => {
  expect(search(all, "linser").map((x) => x.id)).toEqual([1]);
  expect(search(all, "salat").map((x) => x.id)).toEqual([2]);
  expect(search(all, "kokos").map((x) => x.id)).toEqual([3]);
});

test("ignores Norwegian letters when folding", () => {
  expect(search(all, "rodbet").map((x) => x.id)).toEqual([2]);
});

test("requires every word", () => {
  expect(search(all, "suppe kylling")).toEqual([]);
});

test("title matches rank above ingredient matches", () => {
  const list = [r(1, "Sitronkake", ["sukker"]), r(2, "Fiskesuppe", ["1 sitron"])];
  expect(search(list, "sitron").map((x) => x.id)).toEqual([1, 2]);
});
