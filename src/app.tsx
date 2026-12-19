import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";
import { apiDoc } from "./api-doc";
import { type ApiCall, handleMcp } from "./mcp";
import type { Store } from "./db";
import { fetchImage, fetchRecipe, ImportError } from "./import";
import { type Recipe, type RecipeData, type RecipeInput, recipeInput, totalMinutes } from "./recipe";
import { search } from "./search";
import { Home, Results } from "./views/home";
import { RecipePage } from "./views/recipe";

export type AppOptions = {
  store: Store;
  apiToken?: string;
  assetVersion?: string;
  /** Public URL used in API responses, e.g. https://mat.shtian.info */
  publicUrl?: string;
};

type ImageFetcher = typeof fetchImage;

export function createApp(opts: AppOptions & { fetchImage?: ImageFetcher; fetchRecipe?: typeof fetchRecipe }) {
  const { store } = opts;
  const getImage = opts.fetchImage ?? fetchImage;
  const getRecipe = opts.fetchRecipe ?? fetchRecipe;
  const assetVersion = opts.assetVersion ?? "dev";
  const app = new Hono();

  const base = (c: Context) => opts.publicUrl ?? new URL(c.req.url).origin;
  const withUrl = (c: Context, r: Recipe) => ({
    ...r,
    url: `${base(c)}/oppskrift/${r.slug}`,
    imageUrl: r.imageId ? `${base(c)}/img/${r.imageId}` : undefined,
  });
  const summary = (c: Context, r: Recipe) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    tags: r.tags ?? [],
    totalMinutes: totalMinutes(r),
    url: `${base(c)}/oppskrift/${r.slug}`,
  });

  function tagCounts(recipes: Recipe[]): Array<[string, number]> {
    const counts = new Map<string, number>();
    for (const r of recipes) for (const t of r.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nb"));
  }

  function filter(recipes: Recipe[], q: string, tag: string): Recipe[] {
    const tagged = tag ? recipes.filter((r) => r.tags?.includes(tag)) : recipes;
    return search(tagged, q);
  }

  // Applies `image` from the input: a URL is downloaded, null removes, absent keeps.
  async function resolveImage(input: RecipeInput, current?: Recipe): Promise<RecipeData> {
    const { image, ...rest } = input;
    let imageId = current?.imageId;
    if (image === null) imageId = undefined;
    else if (typeof image === "string") imageId = await store.putImage(await getImage(image));
    if (current?.imageId && current.imageId !== imageId) await store.removeImage(current.imageId);
    return { ...rest, imageId };
  }

  app.onError((err, c) => {
    if (err instanceof ImportError) return c.json({ error: err.message }, err.status as 400);
    if (err instanceof z.ZodError) {
      return c.json({ error: "Ugyldig oppskrift", issues: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, 400);
    }
    console.error(err);
    return c.json({ error: "Noe gikk galt på serveren" }, 500);
  });

  // ---- Pages ----

  app.get("/", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    const tag = c.req.query("tag")?.trim() ?? "";
    const all = await store.list();
    const results = filter(all, q, tag);
    if (c.req.query("partial")) {
      return c.html(<Results results={results} total={all.length} q={q} tag={tag} />);
    }
    return c.html(
      <Home
        assetVersion={assetVersion}
        results={results}
        total={all.length}
        tags={tagCounts(all).slice(0, 24)}
        q={q}
        tag={tag}
      />,
    );
  });

  app.get("/oppskrift/:ref", async (c) => {
    const ref = c.req.param("ref");
    const r = await store.get(ref);
    if (!r) return c.notFound();
    if (r.slug !== ref) return c.redirect(`/oppskrift/${r.slug}`, 301);
    return c.html(<RecipePage assetVersion={assetVersion} recipe={r} />);
  });

  app.get("/img/:id", async (c) => {
    const img = await store.getImage(c.req.param("id"));
    if (!img) return c.notFound();
    return c.body(img.bytes as Uint8Array<ArrayBuffer>, 200, {
      "content-type": img.contentType,
      "cache-control": "public, max-age=31536000, immutable",
    });
  });

  // Static files. Versioned URLs (?v=) and fonts never change, so they cache for a year.
  app.get("/public/*", async (c) => {
    const rel = decodeURIComponent(new URL(c.req.url).pathname).slice(1);
    if (rel.includes("..")) return c.notFound();
    const file = Bun.file(rel);
    if (!(await file.exists())) return c.notFound();
    const immutable = c.req.query("v") || rel.startsWith("public/fonts/");
    return c.body(file.stream(), 200, {
      "content-type": file.type,
      "cache-control": immutable ? "public, max-age=31536000, immutable" : "public, max-age=300",
    });
  });

  app.get("/manifest.webmanifest", (c) =>
    c.json({
      name: "Mat",
      short_name: "Mat",
      start_url: "/",
      display: "standalone",
      background_color: "#f4f7f4",
      theme_color: "#f4f7f4",
      icons: [{ src: "/public/icon.svg", sizes: "any", type: "image/svg+xml" }],
    }),
  );

  // ---- API ----

  app.get("/api/health", (c) => c.json({ status: "ok" }));
  app.get("/api", (c) => c.text(apiDoc(base(c)), 200, { "content-type": "text/markdown; charset=utf-8" }));
  app.get("/llms.txt", (c) => c.text(apiDoc(base(c))));

  app.use("/api/*", async (c, next) => {
    if (c.req.method === "GET" || !opts.apiToken) return next();
    if (c.req.header("authorization") !== `Bearer ${opts.apiToken}`) {
      return c.json({ error: "Mangler eller feil API-nøkkel (Authorization: Bearer ...)" }, 401);
    }
    return next();
  });

  app.get("/api/recipes", async (c) => {
    const results = filter(await store.list(), c.req.query("q") ?? "", c.req.query("tag") ?? "");
    const full = c.req.query("full");
    return c.json({ recipes: results.map((r) => (full ? withUrl(c, r) : summary(c, r))) });
  });

  app.get("/api/tags", async (c) => {
    return c.json({ tags: tagCounts(await store.list()).map(([tag, count]) => ({ tag, count })) });
  });

  app.get("/api/export", async (c) => {
    return c.json({ exportedAt: new Date().toISOString(), recipes: (await store.list()).map((r) => withUrl(c, r)) });
  });

  app.get("/api/recipes/:ref", async (c) => {
    const r = await store.get(c.req.param("ref"));
    return r ? c.json(withUrl(c, r)) : c.json({ error: "Fant ikke oppskriften" }, 404);
  });

  app.post("/api/recipes", async (c) => {
    const input = recipeInput.parse(await c.req.json());
    const created = await store.create(await resolveImage(input));
    return c.json(withUrl(c, created), 201);
  });

  app.put("/api/recipes/:ref", async (c) => {
    const current = await store.get(c.req.param("ref"));
    if (!current) return c.json({ error: "Fant ikke oppskriften" }, 404);
    const input = recipeInput.parse(await c.req.json());
    return c.json(withUrl(c, await store.update(current.id, await resolveImage(input, current))));
  });

  app.patch("/api/recipes/:ref", async (c) => {
    const current = await store.get(c.req.param("ref"));
    if (!current) return c.json({ error: "Fant ikke oppskriften" }, 404);
    const patch = (await c.req.json()) as Record<string, unknown>;
    const { id: _id, slug: _slug, createdAt: _c, updatedAt: _u, imageId: _i, ...existing } = current;
    const input = recipeInput.parse({ ...existing, ...patch });
    return c.json(withUrl(c, await store.update(current.id, await resolveImage(input, current))));
  });

  app.delete("/api/recipes/:ref", async (c) => {
    const current = await store.get(c.req.param("ref"));
    if (!current) return c.json({ error: "Fant ikke oppskriften" }, 404);
    await store.remove(current.id);
    if (current.imageId) await store.removeImage(current.imageId);
    return c.json({ deleted: current.id });
  });

  app.put("/api/recipes/:ref/image", async (c) => {
    const current = await store.get(c.req.param("ref"));
    if (!current) return c.json({ error: "Fant ikke oppskriften" }, 404);
    const type = c.req.header("content-type")?.split(";")[0]?.trim() ?? "";
    let image: { contentType: string; bytes: Uint8Array };
    if (type.startsWith("image/")) {
      const bytes = new Uint8Array(await c.req.arrayBuffer());
      if (bytes.byteLength > 10 * 1024 * 1024) return c.json({ error: "Bildet er større enn 10 MB" }, 413);
      image = { contentType: type, bytes };
    } else {
      const { url } = z.object({ url: z.string().url() }).parse(await c.req.json());
      image = await getImage(url);
    }
    const imageId = await store.putImage(image);
    const { id, slug: _s, createdAt: _c, updatedAt: _u, ...data } = current;
    const updated = await store.update(id, { ...data, imageId });
    if (current.imageId) await store.removeImage(current.imageId);
    return c.json(withUrl(c, updated));
  });

  app.post("/api/import", async (c) => {
    const body = z.object({ url: z.string().url(), save: z.boolean().optional() }).parse(await c.req.json());
    const draft = await getRecipe(body.url);
    if (!body.save) return c.json({ draft });
    const input = recipeInput.parse(draft);
    let data: RecipeData;
    try {
      data = await resolveImage(input);
    } catch {
      // A broken photo link should not lose the recipe.
      data = await resolveImage({ ...input, image: undefined });
    }
    const created = await store.create(data);
    return c.json(withUrl(c, created), 201);
  });

  // MCP for agents (e.g. Grok Bot over Tailscale). Same token as the API, sent
  // as a Bearer header or, for clients that only take a URL, as /mcp/<token>.
  const mcp = async (c: Context) => {
    const key = c.req.param("key");
    if (opts.apiToken && c.req.header("authorization") !== `Bearer ${opts.apiToken}` && key !== opts.apiToken) {
      return c.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } }, 401);
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
    }
    const origin = new URL(c.req.url).origin;
    const api: ApiCall = async (method, path, payload) => {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (opts.apiToken) headers.authorization = `Bearer ${opts.apiToken}`;
      const res = await app.request(new Request(origin + path, {
        method,
        headers,
        body: payload === undefined ? undefined : JSON.stringify(payload),
      }));
      const text = await res.text();
      let data: unknown = text;
      try {
        data = JSON.parse(text);
      } catch {}
      return { status: res.status, data };
    };
    const reply = await handleMcp(body, api);
    return reply ? c.json(reply) : c.body(null, 202);
  };
  const notAllowed = (c: Context) => c.text("Method Not Allowed", 405, { allow: "POST" });
  for (const path of ["/mcp", "/mcp/:key"]) {
    app.post(path, mcp);
    app.get(path, notAllowed);
    app.delete(path, notAllowed);
  }

  return app;
}
