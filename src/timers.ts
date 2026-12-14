// Finds durations in step text ("kok i 20 minutter", "bake 1 hour") so the
// page can offer a timer for them.

const NUM = "\\d+(?:[.,]\\d+)?";
const DURATION = new RegExp(
  `(${NUM})(?:\\s*(?:-|–|—|til|to)\\s*(${NUM}))?\\s*(minutter|minutt|min|minutes|minute|mins|timer|time|hours|hour|hrs|hr|sekunder|sekund|sek|seconds|second|secs|sec)(?![a-zæøå])`,
  "gi",
);

export type Segment = { text: string } | { text: string; seconds: number };

function unitSeconds(unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith("t") || u.startsWith("h")) return 3600;
  if (u.startsWith("s")) return 1;
  return 60;
}

/** Splits step text into plain text and timer segments. A range uses its lower bound. */
export function findTimers(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(DURATION)) {
    const index = m.index ?? 0;
    const seconds = Math.round(Number((m[1] as string).replace(",", ".")) * unitSeconds(m[3] as string));
    if (!seconds || seconds > 24 * 3600) continue;
    if (index > last) out.push({ text: text.slice(last, index) });
    out.push({ text: m[0], seconds });
    last = index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
