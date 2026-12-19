import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { openStore } from "../src/db";

let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  app = createApp({
    store: await openStore("sqlite::memory:"),
    apiToken: "secret",
    publicUrl: "https://mat.test",
    fetchImage: async () => ({ contentType: "image/png", bytes: new Uint8Array([137, 80, 78, 71]) }),
    fetchRecipe: async (url) => ({
      title: "Surkål",
      ingredients: [{ items: ["1 kg hodekål"] }],
      steps: [{ items: ["Kok i 45 minutter."] }],
      tags: [],
      source: { url },
    }),
  });
});

let nextId = 1;
async function rpc(method: string, params?: object, auth = "Bearer secret", path = "/mcp") {
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (auth) headers.authorization = auth;
  const res = await app.request(path, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
  return { status: res.status, body: res.status === 202 ? null : ((await res.json()) as any) };
}
const call = async (name: string, args: object = {}) => (await rpc("tools/call", { name, arguments: args })).body.result;

describe("MCP", () => {
  test("rejects requests without the token", async () => {
    expect((await rpc("tools/list", {}, "")).status).toBe(401);
    expect((await rpc("tools/list", {}, "Bearer wrong")).status).toBe(401);
  });

  test("accepts the token in the path", async () => {
    const { status, body } = await rpc("tools/list", {}, "", "/mcp/secret");
    expect(status).toBe(200);
    expect(body.result.tools.length).toBeGreaterThan(5);
  });

  test("initialize negotiates the version and gives instructions", async () => {
    const { body } = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    expect(body.result.protocolVersion).toBe("2025-06-18");
    expect(body.result.capabilities.tools).toBeDefined();
    expect(body.result.instructions).toContain("import_recipe");
    const unknown = await rpc("initialize", { protocolVersion: "1999-01-01" });
    expect(unknown.body.result.protocolVersion).toBe("2025-11-25");
  });

  test("notifications get 202 and GET is not allowed", async () => {
    const res = await app.request("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer secret" },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    });
    expect(res.status).toBe(202);
    expect((await app.request("/mcp", { headers: { authorization: "Bearer secret" } })).status).toBe(405);
  });

  test("import, create, search, patch and get", async () => {
    const imported = await call("import_recipe", { url: "https://example.com/surkal" });
    expect(imported.isError).toBe(false);
    const draft = imported.structuredContent.draft;

    const created = await call("create_recipe", { recipe: { ...draft, tags: ["Julemat"] } });
    expect(created.isError).toBe(false);
    expect(created.structuredContent.url).toBe("https://mat.test/oppskrift/surkal");

    const found = await call("search_recipes", { query: "surkal" });
    expect(found.structuredContent.recipes.map((r: any) => r.slug)).toEqual(["surkal"]);

    await call("patch_recipe", { ref: "surkal", fields: { notes: "Smak til." } });
    const got = await call("get_recipe", { ref: "surkal" });
    expect(got.structuredContent.notes).toBe("Smak til.");
    expect(got.structuredContent.tags).toEqual(["julemat"]);

    const tags = await call("list_tags");
    expect(tags.structuredContent.tags).toEqual([{ tag: "julemat", count: 1 }]);
  });

  test("week plan tools", async () => {
    await call("create_recipe", { recipe: { title: "Surkål", ingredients: ["1 kål"], steps: ["Kok i 1 time."] } });
    const added = await call("add_to_plan", { ref: "surkal" });
    expect(added.isError).toBe(false);
    expect(added.structuredContent.until).toBeString();
    const plan = await call("get_plan");
    expect(plan.structuredContent.plan.map((r: any) => r.slug)).toEqual(["surkal"]);
    expect((await call("remove_from_plan", { ref: "surkal" })).structuredContent.removed).toBe(true);
    expect((await call("get_plan")).structuredContent.plan).toEqual([]);
  });

  test("cooking log tools", async () => {
    await call("create_recipe", { recipe: { title: "Surkål", ingredients: ["1 kål"], steps: ["Kok i 1 time."] } });
    const added = await call("add_log_entry", { ref: "surkal", text: "Mer karve neste gang.", date: "2026-12-19" });
    expect(added.isError).toBe(false);
    expect(added.structuredContent).toMatchObject({ date: "2026-12-19", text: "Mer karve neste gang." });
    const log = await call("get_log", { ref: "surkal" });
    expect(log.structuredContent.log.map((e: any) => e.text)).toEqual(["Mer karve neste gang."]);
    const removed = await call("remove_log_entry", { ref: "surkal", entryId: added.structuredContent.id });
    expect(removed.isError).toBe(false);
    expect((await call("get_log", { ref: "surkal" })).structuredContent.log).toEqual([]);
  });

  test("validation errors come back as tool errors", async () => {
    const res = await call("create_recipe", { recipe: { title: "" } });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("issues");
    const missing = await call("get_recipe", { ref: "finnes-ikke" });
    expect(missing.isError).toBe(true);
  });

  test("unknown tool and method", async () => {
    expect((await rpc("tools/call", { name: "nope" })).body.error.code).toBe(-32602);
    expect((await rpc("resources/list")).body.error.code).toBe(-32601);
  });
});
