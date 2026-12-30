import { describe, expect, test } from "bun:test";
import { formatQuantity, parseIngredient, scaleIngredient } from "../src/quantity";

describe("parseIngredient", () => {
  test.each([
    ["300 g røde linser", 300, null, "g", "røde linser"],
    ["300g smør", 300, null, "g", "smør"],
    ["1 1/2 dl melk", 1.5, null, "dl", "melk"],
    ["1½ dl fløte", 1.5, null, "dl", "fløte"],
    ["½ ts salt", 0.5, null, "ts", "salt"],
    ["1,5 kg poteter", 1.5, null, "kg", "poteter"],
    ["2–3 fedd hvitløk", 2, 3, "fedd", "hvitløk"],
    ["2-3 fedd hvitløk", 2, 3, "fedd", "hvitløk"],
    ["2 løk, finhakket", 2, null, "", "løk, finhakket"],
    ["1 cup flour", 1, null, "cup", "flour"],
    ["3 Tbsp. butter", 3, null, "Tbsp", "butter"],
  ])("%s", (line, qty, qtyMax, unit, name) => {
    expect(parseIngredient(line)).toEqual({ qty, qtyMax, unit, name });
  });

  test("lines without an amount keep the whole text", () => {
    expect(parseIngredient("Salt og pepper")).toEqual({ qty: null, qtyMax: null, unit: "", name: "Salt og pepper" });
  });
});

describe("formatQuantity", () => {
  test("fractions for spoons and pieces", () => {
    expect(formatQuantity(1.5, "ss")).toBe("1½");
    expect(formatQuantity(0.25, "ts")).toBe("¼");
    expect(formatQuantity(0.6667, "")).toBe("⅔");
  });
  test("decimals for metric units", () => {
    expect(formatQuantity(1.5, "dl")).toBe("1,5");
    expect(formatQuantity(1.5, "dl", ".")).toBe("1.5");
  });
  test("rounds large amounts", () => {
    expect(formatQuantity(12.4, "g")).toBe("12");
    expect(formatQuantity(452, "g")).toBe("450");
  });
});

test("scaleIngredient scales ranges", () => {
  expect(scaleIngredient(parseIngredient("2–3 fedd hvitløk"), 2)).toBe("4–6");
  expect(scaleIngredient(parseIngredient("300 g linser"), 1.5)).toBe("450");
  expect(scaleIngredient(parseIngredient("Salt"), 2)).toBe("");
});

test("small amounts never round to zero or up to a whole", () => {
  expect(scaleIngredient(parseIngredient("¼ ts salt"), 0.5)).toBe("⅛");
  expect(formatQuantity(1 / 16, "ts")).toBe("0,063");
  expect(formatQuantity(0.03, "l")).toBe("0,03");
  expect(formatQuantity(0.25, "dl")).toBe("0,25");
});

test("spoons snap to kitchen fractions", () => {
  expect(formatQuantity(1.9, "ts")).toBe("2");
  expect(formatQuantity(1.2, "ss")).toBe("1¼");
  expect(formatQuantity(0.1, "ts")).toBe("⅛");
});
