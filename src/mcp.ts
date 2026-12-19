// MCP server (Streamable HTTP, stateless JSON responses) at /mcp.
// Every tool is a thin call into the HTTP API, so validation, image handling
// and import behave exactly as they do for REST clients.
import { z } from "zod";
import { formatRules } from "./api-doc";
import { recipeInput } from "./recipe";

/** Calls the app's own HTTP API and returns status plus parsed JSON. */
export type ApiCall = (method: string, path: string, body?: unknown) => Promise<{ status: number; data: unknown }>;

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const recipeSchema = (() => {
  const { $schema: _, ...schema } = z.toJSONSchema(recipeInput, { io: "input" }) as Record<string, unknown>;
  return schema;
})();

const ref = { type: "string", description: "Recipe id or slug." };

export const instructions = `Mat is the owner's personal recipe collection (website: read-only; you maintain it with these tools).

Workflows:
- Save from a URL: search_recipes first to avoid duplicates, then import_recipe (returns an unsaved draft), clean the draft by the rules below, then create_recipe. If import_recipe fails because the page has no recipe data, read the page yourself and create_recipe with source.url set.
- Save from a photo or pasted text: transcribe faithfully into the recipe format and create_recipe. Do not invent amounts, times or steps; put uncertainties in notes.
- Edit: get_recipe, change only what was asked, then update_recipe with the whole recipe, or patch_recipe for a few top-level fields. Arrays are replaced, never merged.
- Find: search_recipes (all words must match; Norwegian letters are folded, so "rodbet" finds "rødbet").
- Week plan: when the owner says they will cook something this week (or asks you to pick dinners), find the recipes and add_to_plan each one. They show under "Denne uka" on the front page for 7 days. get_plan lists them; remove_from_plan takes one off. Planning does not change the recipe.
Always give the owner the recipe's url when you are done. Check list_tags and reuse existing tags.

Recipe format rules:
${formatRules}`;

type Tool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, boolean>;
  run: (args: Record<string, unknown>, api: ApiCall) => Promise<{ status: number; data: unknown }>;
};

const enc = encodeURIComponent;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

export const tools: Tool[] = [
  {
    name: "search_recipes",
    description:
      "Search the recipe collection. Every word must match (title, tags, ingredients, description, steps). Leave query empty to list all. Returns summaries with id, slug, title, tags, totalMinutes and url.",
    inputSchema: obj({
      query: { type: "string", description: "Search words, e.g. 'linser sitron'." },
      tag: { type: "string", description: "Only recipes with this tag." },
    }),
    annotations: readOnly,
    run: (a, api) => {
      const qs = new URLSearchParams();
      if (str(a.query)) qs.set("q", str(a.query));
      if (str(a.tag)) qs.set("tag", str(a.tag));
      return api("GET", `/api/recipes?${qs}`);
    },
  },
  {
    name: "get_recipe",
    description: "Get one complete recipe by id or slug.",
    inputSchema: obj({ ref }, ["ref"]),
    annotations: readOnly,
    run: (a, api) => api("GET", `/api/recipes/${enc(str(a.ref))}`),
  },
  {
    name: "list_tags",
    description: "List the tags in use, with counts. Reuse these when tagging.",
    inputSchema: obj({}),
    annotations: readOnly,
    run: (_a, api) => api("GET", "/api/tags"),
  },
  {
    name: "import_recipe",
    description:
      "Read the schema.org recipe data on a web page and return an unsaved draft in the recipe format. Review and clean it, then save it with create_recipe.",
    inputSchema: obj({ url: { type: "string", format: "uri", description: "Recipe page URL." } }, ["url"]),
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    run: (a, api) => api("POST", "/api/import", { url: str(a.url), save: false }),
  },
  {
    name: "create_recipe",
    description: "Save a new recipe. Returns the stored recipe with its url. `image` may be a photo URL to download.",
    inputSchema: obj({ recipe: recipeSchema }, ["recipe"]),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    run: (a, api) => api("POST", "/api/recipes", a.recipe),
  },
  {
    name: "update_recipe",
    description:
      "Replace a whole recipe (get_recipe first and send everything back). The image is kept unless `image` is given; null removes it.",
    inputSchema: obj({ ref, recipe: recipeSchema }, ["ref", "recipe"]),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    run: (a, api) => api("PUT", `/api/recipes/${enc(str(a.ref))}`, a.recipe),
  },
  {
    name: "patch_recipe",
    description:
      "Change some top-level fields of a recipe, e.g. {\"tags\": [\"suppe\"]} or {\"notes\": \"...\"}. Arrays are replaced, not merged.",
    inputSchema: obj(
      { ref, fields: { type: "object", description: "Top-level recipe fields to set.", additionalProperties: true } },
      ["ref", "fields"],
    ),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    run: (a, api) => api("PATCH", `/api/recipes/${enc(str(a.ref))}`, a.fields),
  },
  {
    name: "get_plan",
    description:
      "List the recipes on the week plan (\"Denne uka\" on the front page), oldest first, with addedAt and until (7 days after adding).",
    inputSchema: obj({}),
    annotations: readOnly,
    run: (_a, api) => api("GET", "/api/plan"),
  },
  {
    name: "add_to_plan",
    description:
      "Put a recipe on the week plan, so it shows under \"Denne uka\" for the next 7 days. Adding it again restarts the 7 days.",
    inputSchema: obj({ ref }, ["ref"]),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (a, api) => api("PUT", `/api/plan/${enc(str(a.ref))}`),
  },
  {
    name: "remove_from_plan",
    description: "Take a recipe off the week plan. The recipe itself is kept.",
    inputSchema: obj({ ref }, ["ref"]),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: (a, api) => api("DELETE", `/api/plan/${enc(str(a.ref))}`),
  },
  {
    name: "set_recipe_image",
    description: "Download a photo from a URL and use it as the recipe's image.",
    inputSchema: obj({ ref, url: { type: "string", format: "uri", description: "Image URL." } }, ["ref", "url"]),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    run: (a, api) => api("PUT", `/api/recipes/${enc(str(a.ref))}/image`, { url: str(a.url) }),
  },
];

type JsonRpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const result = (id: JsonRpc["id"], value: unknown) => ({ jsonrpc: "2.0", id, result: value });
const error = (id: JsonRpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: JsonRpc, api: ApiCall): Promise<object | null> {
  if (!msg || typeof msg !== "object" || typeof msg.method !== "string") return error(msg?.id, -32600, "Invalid request");
  const isNotification = msg.id === undefined;
  if (isNotification) return null;
  const { id, method, params = {} } = msg;

  switch (method) {
    case "initialize": {
      const asked = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return result(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "mat", title: "Mat – oppskrifter", version: "1.0.0" },
        instructions,
      });
    }
    case "ping":
      return result(id, {});
    case "tools/list":
      return result(id, { tools: tools.map(({ run: _, ...t }) => t) });
    case "tools/call": {
      const tool = tools.find((t) => t.name === params.name);
      if (!tool) return error(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      try {
        const { status, data } = await tool.run(args, api);
        const ok = status < 400;
        return result(id, {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          ...(ok && data && typeof data === "object" && !Array.isArray(data) ? { structuredContent: data } : {}),
          isError: !ok,
        });
      } catch (e) {
        return result(id, { content: [{ type: "text", text: `Error: ${(e as Error).message}` }], isError: true });
      }
    }
    default:
      return error(id, -32601, `Method not found: ${method}`);
  }
}

/** Handles one POST to /mcp. Returns the JSON-RPC response body, or null for 202 Accepted. */
export async function handleMcp(body: unknown, api: ApiCall): Promise<object | null> {
  if (Array.isArray(body)) {
    const replies = (await Promise.all(body.map((m) => handle(m as JsonRpc, api)))).filter((r) => r !== null);
    return replies.length ? replies : null;
  }
  return handle(body as JsonRpc, api);
}
