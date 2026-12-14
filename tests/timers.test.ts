import { expect, test } from "bun:test";
import { findTimers } from "../src/timers";

test("finds Norwegian and English durations", () => {
  const segs = findTimers("Kok i 20 minutter, la hvile 1 time. Bake for 10-12 min.");
  expect(segs.filter((s) => "seconds" in s)).toEqual([
    { text: "20 minutter", seconds: 1200 },
    { text: "1 time", seconds: 3600 },
    { text: "10-12 min", seconds: 600 },
  ]);
  expect(segs.map((s) => s.text).join("")).toBe("Kok i 20 minutter, la hvile 1 time. Bake for 10-12 min.");
});

test("does not match words that start like units", () => {
  expect(findTimers("Tilsett 2 timian-kvaster").some((s) => "seconds" in s)).toBe(false);
  expect(findTimers("Bruk 3 minimale").some((s) => "seconds" in s)).toBe(false);
});
