import { describe, expect, test } from "bun:test";
import { recipeText, type ShareRecipe, shoppingList } from "../src/share";

const soup: ShareRecipe = {
  title: "Linsesuppe",
  description: "Rask suppe.",
  time: "40 min",
  servings: 4,
  ingredients: [
    { items: ["300 g røde linser", "2–3 fedd hvitløk, presset"] },
    { section: "Til servering", items: ["1,5 dl yoghurt", "Salt og pepper"] },
  ],
  steps: [{ items: ["Kok linsene."] }, { section: "Servering", items: ["Topp med yoghurt."] }],
  notes: "Kan fryses.",
  source: "Eksempel, https://example.com/suppe",
  decimal: ",",
};

describe("recipeText", () => {
  test("writes the whole recipe as plain text", () => {
    expect(recipeText(soup)).toBe(`Linsesuppe

Rask suppe.

40 min · 4 porsjoner

INGREDIENSER
- 300 g røde linser
- 2–3 fedd hvitløk, presset

Til servering:
- 1,5 dl yoghurt
- Salt og pepper

FREMGANGSMÅTE
1. Kok linsene.

Servering:
2. Topp med yoghurt.

NOTATER
Kan fryses.

Kilde: Eksempel, https://example.com/suppe`);
  });

  test("scales amounts and says what the steps were written for", () => {
    const text = recipeText(soup, 2);
    expect(text).toContain("8 porsjoner (stegene er skrevet for 4)");
    expect(text).toContain("- 600 g røde linser\n- 4–6 fedd hvitløk, presset");
  });

  test("leaves out what the recipe doesn't have", () => {
    const bare: ShareRecipe = { title: "Egg", ingredients: [{ items: ["1 egg"] }], steps: [], decimal: "," };
    expect(recipeText(bare)).toBe("Egg\n\nINGREDIENSER\n- 1 egg");
    expect(recipeText(bare, 2)).toContain("Mengde ×2");
  });

  test("warns about unscaled steps also without a servings count", () => {
    const text = recipeText({ ...soup, servings: undefined }, 2);
    expect(text).toContain("Mengde ×2 (stegene er skrevet for ×1)");
  });

  test("keeps floating-point noise out of the servings", () => {
    expect(recipeText({ ...soup, servings: 11 }, 15 / 11)).toContain("· 15 porsjoner");
    expect(recipeText({ ...soup, servings: 49 }, 1 / 49)).toContain("· 1 porsjon (");
  });
});

describe("shoppingList", () => {
  const part = (items: string[], factor = 1, skip: number[] = []) => ({
    recipe: { ingredients: [{ items }], decimal: "," },
    factor,
    skip,
  });

  test("is one scaled ingredient per line, without headings", () => {
    expect(shoppingList([{ recipe: soup, factor: 2, skip: [] }])).toEqual([
      "600 g røde linser",
      "4–6 fedd hvitløk, presset",
      "3 dl yoghurt",
      "Salt og pepper",
    ]);
  });

  test("skips ticked ingredients, counted across groups", () => {
    expect(shoppingList([{ recipe: soup, factor: 1, skip: [0, 2] }])).toEqual([
      "2–3 fedd hvitløk, presset",
      "Salt og pepper",
    ]);
  });

  test("adds up the same ingredient across recipes, each at its own scale", () => {
    expect(
      shoppingList([part(["100 g smør", "2–3 fedd hvitløk", "Salt"], 2), part(["50 g Smør", "1 fedd hvitløk", "salt"])]),
    ).toEqual(["250 g smør", "5–7 fedd hvitløk", "Salt"]);
  });

  test("keeps different units and unmeasured amounts apart", () => {
    expect(shoppingList([part(["2 ss smør", "smør"]), part(["50 g smør"])])).toEqual(["2 ss smør", "smør", "50 g smør"]);
  });
});
