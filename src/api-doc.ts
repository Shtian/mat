// Shared by the HTTP docs and the MCP server instructions.
export const formatRules = `- Only \`title\`, \`ingredients\` and \`steps\` are required. \`ingredients\` and \`steps\` may also be flat string arrays.
- One ingredient per line, amount first: "300 g røde linser", "1 ½ dl melk", "2–3 fedd hvitløk". The amount is scaled when the reader changes servings. Lines without an amount ("Salt og pepper") are fine.
- Use metric units and the recipe's own language. Norwegian abbreviations: ss, ts, krm, dl, stk, fedd.
- One action per step. Write durations as "20 minutter" or "1 time"; the page turns them into timers.
- Times are whole minutes. \`servings\` is a number.
- Tags: lowercase, a few words such as dish type, main ingredient, cuisine, occasion. Reuse existing tags.
- \`image\` is a URL the server downloads and stores. Use \`null\` to remove the image. Omit it to keep the current one.
- Do not invent facts. Keep the source URL when the recipe came from the web.`;

// Served at /api and /llms.txt. This is what an agent reads first.
export function apiDoc(base: string): string {
  return `# Mat API

Mat is a personal recipe collection. Agents add, edit and search recipes here; the website is read-only.
Base URL: ${base}

MCP clients can use \`POST /mcp\` instead (same token), which offers these operations as tools.

All bodies are JSON. Writes need \`Authorization: Bearer <token>\` when the server has MAT_API_TOKEN set.

## Recipe format

\`\`\`json
{
  "title": "Linsesuppe med sitron",
  "description": "One or two sentences about the dish.",
  "servings": 4,
  "servingsUnit": "porsjoner",
  "times": { "prep": 15, "cook": 30, "total": 45 },
  "ingredients": [
    { "items": ["2 ss olivenolje", "1 løk, finhakket", "300 g røde linser"] },
    { "section": "Til servering", "items": ["1 sitron", "Frisk koriander"] }
  ],
  "steps": [
    { "items": ["Fres løken i oljen til den er myk, ca. 5 minutter.", "Tilsett linser og kraft, og kok i 20 minutter."] }
  ],
  "notes": "Free text. Blank lines separate paragraphs; lines starting with '- ' become a list.",
  "tags": ["suppe", "vegetar", "hverdag"],
  "source": { "url": "https://example.com/linsesuppe", "name": "example.com" },
  "language": "nb",
  "image": "https://example.com/photo.jpg",
  "imageAlt": "A bowl of soup"
}
\`\`\`

Rules that make the page work well:
${formatRules}

## Endpoints

- \`GET /api/recipes?q=linser&tag=suppe\` — search. Returns summaries: id, slug, title, description, tags, totalMinutes, url. Add \`full=1\` for complete recipes.
- \`GET /api/recipes/{id or slug}\` — one recipe, complete.
- \`POST /api/recipes\` — create. Returns 201 and the stored recipe with its \`url\`.
- \`PUT /api/recipes/{id or slug}\` — replace the whole recipe (keeps the image unless \`image\` is given).
- \`PATCH /api/recipes/{id or slug}\` — change some top-level fields, e.g. \`{"tags": ["suppe"]}\`. Arrays are replaced, not merged.
- \`DELETE /api/recipes/{id or slug}\` — delete. Only when the owner asks.
- \`PUT /api/recipes/{id or slug}/image\` — upload a photo as the raw request body with an \`image/*\` content type, or JSON \`{"url": "..."}\`.
- \`POST /api/import\` with \`{"url": "https://...", "save": false}\` — reads the schema.org Recipe that most recipe sites embed and returns a draft in the format above. With \`"save": true\` it is stored right away. Returns 422 when the page has none: then read the page yourself and POST the recipe.
- \`GET /api/recipes/{id or slug}/log\` — the recipe's cooking log, newest first: \`{"id": 1, "log": [{"id", "recipeId", "date", "text", "createdAt"}]}\`. Shown under «Historikk» on the recipe page.
- \`POST /api/recipes/{id or slug}/log\` with \`{"text": "...", "date": "2026-12-19"}\` — add an entry. \`date\` (YYYY-MM-DD, the day it was cooked) defaults to today in Norway. Returns 201 and the entry. The recipe itself is not changed.
- \`DELETE /api/recipes/{id or slug}/log/{entry id}\` — delete one entry. Only when the owner asks.
- \`GET /api/plan\` — the week plan: recipes the owner means to cook soon, shown under «Denne uka» on the front page. Returns \`{"days": 7, "plan": [...]}\`, each a summary plus \`addedAt\` and \`until\`. Entries drop off 7 days after they were added.
- \`PUT /api/plan/{id or slug}\` — put a recipe on the plan (no body). Adding it again restarts the 7 days.
- \`DELETE /api/plan/{id or slug}\` — take a recipe off the plan. The recipe is kept.
- \`GET /api/tags\` — tags in use, with counts.
- \`GET /api/export\` — every recipe as JSON, each with its cooking \`log\`, for backups.

## Typical tasks

- **Save from a URL:** POST /api/import with save=false, review the draft (fix ingredient lines, add tags, translate nothing), then POST /api/recipes. If import returns 422, fetch the page yourself and write the recipe.
- **Save from a photo or pasted text:** transcribe it into the format above and POST /api/recipes. A photo of the finished dish can be uploaded with PUT .../image.
- **Edit:** GET the recipe, change what was asked, PUT it back. For small changes PATCH is fine.
- **Find:** GET /api/recipes?q=... and give the owner the \`url\` of the best match.
- **Log what happened while cooking:** when the owner says what they learned or noticed while cooking a recipe ("neste gang: mer sitron", "doblet og trengte 10 min ekstra"), find it and POST /api/recipes/{id}/log with their words and the day they cooked it. Don't fold it into the recipe or its \`notes\`, unless they ask for the recipe itself to change.
- **Plan the week:** when the owner says they will cook something this week, or asks you to suggest dinners, find the recipes and PUT /api/plan/{id} for each. GET /api/plan shows what is already planned. Planning never changes the recipe itself.
`;
}
