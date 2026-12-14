import { expect, test } from "bun:test";
import { isoMinutes, recipeFromHtml } from "../src/import";

const page = `<html><head>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{
  "@type":["Recipe"],
  "name":"Fiskesuppe &amp; aioli",
  "description":"<p>God suppe.</p>",
  "recipeYield":["4","4 porsjoner"],
  "prepTime":"PT15M","cookTime":"PT1H","totalTime":"PT1H15M",
  "recipeIngredient":["400 g torsk","2 dl fløte"],
  "recipeInstructions":[
    {"@type":"HowToSection","name":"Suppe","itemListElement":[{"@type":"HowToStep","text":"Kok kraften i 10 minutter."}]},
    {"@type":"HowToStep","text":"Server."}
  ],
  "keywords":"fisk, suppe",
  "recipeCategory":"Middag",
  "image":{"@type":"ImageObject","url":"/img/suppe.jpg"},
  "inLanguage":"nb-NO"
}]}</script></head></html>`;

test("reads schema.org Recipe from JSON-LD", () => {
  const r = recipeFromHtml(page, "https://www.example.no/fiskesuppe");
  expect(r.title).toBe("Fiskesuppe & aioli");
  expect(r.description).toBe("God suppe.");
  expect(r.servings).toBe(4);
  expect(r.times).toEqual({ prep: 15, cook: 60, total: 75 });
  expect(r.ingredients).toEqual([{ items: ["400 g torsk", "2 dl fløte"] }]);
  expect(r.steps).toEqual([{ section: "Suppe", items: ["Kok kraften i 10 minutter."] }, { items: ["Server."] }]);
  expect(r.tags).toEqual(["middag", "fisk", "suppe"]);
  expect(r.image).toBe("https://www.example.no/img/suppe.jpg");
  expect(r.source).toEqual({ url: "https://www.example.no/fiskesuppe", name: "example.no" });
  expect(r.language).toBe("nb");
});

test("pages without a recipe give a 422", () => {
  expect(() => recipeFromHtml("<html></html>", "https://example.com")).toThrow(/schema.org/);
});

test("isoMinutes", () => {
  expect(isoMinutes("PT1H30M")).toBe(90);
  expect(isoMinutes("P0DT0H20M")).toBe(20);
  expect(isoMinutes("garbage")).toBeUndefined();
});
