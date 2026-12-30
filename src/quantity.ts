// Parses the leading quantity of an ingredient line so it can be scaled.
// Shared by the server (first render) and the browser (servings stepper).

const UNICODE_FRACTIONS: Record<string, number> = {
  "½": 1 / 2,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 1 / 4,
  "¾": 3 / 4,
  "⅕": 1 / 5,
  "⅙": 1 / 6,
  "⅛": 1 / 8,
  "⅜": 3 / 8,
  "⅝": 5 / 8,
  "⅞": 7 / 8,
};

const FRAC = "[½⅓⅔¼¾⅕⅙⅛⅜⅝⅞]";
// One amount: "1 1/2", "1½", "1 ½", "1,5", "1.5", "1/2", "½", "2".
const AMOUNT = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*${FRAC}|\\d+[.,]\\d+|\\d+\\/\\d+|${FRAC}|\\d+)`;
const RANGE_SEP = "\\s*(?:-|–|—|til|to)\\s*";
const LEADING = new RegExp(`^\\s*(${AMOUNT})(?:${RANGE_SEP}(${AMOUNT}))?`, "i");

// Units that are written after the amount. Matched case-insensitively,
// with an optional trailing period.
const UNITS = [
  "g", "gram", "kg", "kilo", "mg", "l", "liter", "dl", "cl", "ml",
  "ss", "ts", "krm", "spiseskje", "spiseskjeer", "teskje", "teskjeer",
  "stk", "fedd", "boks", "bokser", "pk", "pakke", "pakker", "neve", "never",
  "klype", "klyper", "skive", "skiver", "bunt", "kvast", "kopp", "kopper",
  "beger", "glass", "flaske", "flasker", "plate", "plater", "terning", "terninger",
  "cup", "cups", "tbsp", "tsp", "tablespoon", "tablespoons", "teaspoon", "teaspoons",
  "oz", "ounce", "ounces", "lb", "lbs", "pound", "pounds", "pinch", "pinches",
  "clove", "cloves", "can", "cans", "slice", "slices", "handful", "handfuls",
  "bunch", "bunches", "stick", "sticks", "package", "packages", "jar", "jars",
];
const UNIT_SET = new Set(UNITS);
// Units where a decimal reads better than a fraction ("12,5 g", not "12 ½ g").
const METRIC = new Set(["g", "gram", "kg", "kilo", "mg", "l", "liter", "dl", "cl", "ml"]);

export type ParsedIngredient = {
  /** Lower bound of the amount, or null when the line has none ("salt og pepper"). */
  qty: number | null;
  /** Upper bound for ranges like "2–3 fedd". */
  qtyMax: number | null;
  unit: string;
  /** The rest of the line, without amount and unit. */
  name: string;
};

function parseAmount(text: string): number {
  const t = text.trim();
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const uni = t.match(new RegExp(`^(\\d+)?\\s*(${FRAC})$`));
  if (uni) return Number(uni[1] ?? 0) + (UNICODE_FRACTIONS[uni[2] as string] ?? 0);
  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return Number(t.replace(",", "."));
}

export function parseIngredient(line: string): ParsedIngredient {
  const m = line.match(LEADING);
  if (!m) return { qty: null, qtyMax: null, unit: "", name: line.trim() };
  const qty = parseAmount(m[1] as string);
  const qtyMax = m[2] ? parseAmount(m[2]) : null;
  let rest = line.slice(m[0].length);
  let unit = "";
  // "300g" and "300 g" both work.
  const u = rest.match(/^\s*([a-zA-ZæøåÆØÅ]+)\.?(?=\s|$|,)/);
  if (u && UNIT_SET.has((u[1] as string).toLowerCase())) {
    unit = u[1] as string;
    rest = rest.slice(u[0].length);
  }
  if (!Number.isFinite(qty)) return { qty: null, qtyMax: null, unit: "", name: line.trim() };
  return { qty, qtyMax, unit, name: rest.trim() };
}

const NICE_FRACTIONS: Array<[number, string]> = [
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
];

export function formatQuantity(n: number, unit = "", decimal = ","): string {
  if (n <= 0) return "0";
  const metric = METRIC.has(unit.toLowerCase());
  if (n >= 100) return String(Math.round(n / 5) * 5);
  if (n >= 10) return String(Math.round(n));
  // Small amounts must not round to nothing, or up to a whole spoon.
  if (metric ? n < 1 : n <= 1 / 16) return String(Number(n.toPrecision(2))).replace(".", decimal);
  const whole = Math.floor(n);
  const frac = n - whole;
  if (frac < 0.04) return String(whole);
  if (frac > 0.96) return String(whole + 1);
  if (!metric) {
    // Spoons, cups and pieces snap to the nearest kitchen fraction.
    let best: [number, string] = [0, ""];
    for (const candidate of [[0, ""], ...NICE_FRACTIONS, [1, ""]] as Array<[number, string]>) {
      if (Math.abs(frac - candidate[0]) < Math.abs(frac - best[0])) best = candidate;
    }
    if (best[0] === 0) return String(whole);
    if (best[0] === 1) return String(whole + 1);
    return whole ? `${whole}${best[1]}` : best[1];
  }
  const rounded = Math.round(n * 10) / 10;
  return String(rounded).replace(".", decimal);
}

export function scaleIngredient(p: ParsedIngredient, factor: number, decimal = ","): string {
  if (p.qty === null) return "";
  const low = formatQuantity(p.qty * factor, p.unit, decimal);
  if (p.qtyMax === null) return low;
  return `${low}–${formatQuantity(p.qtyMax * factor, p.unit, decimal)}`;
}
