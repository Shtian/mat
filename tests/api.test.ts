import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { openStore, type Store } from "../src/db";

// Runs against in-memory SQLite, and also against Postgres when
// TEST_POSTGRES_URL is set.
const targets: Array<[string, string]> = [["sqlite", "sqlite::memory:"]];
if (process.env.TEST_POSTGRES_URL) targets.push(["postgres", process.env.TEST_POSTGRES_URL]);

const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const soup = {
  title: "Linsesuppe med sitron",
  servings: 4,
  ingredients: ["300 g røde linser", "1 sitron"],
  steps: ["Kok linsene i 20 minutter."],
  tags: ["Suppe", "suppe", "Vegetar"],
  image: "https://example.com/soup.png",
};

for (const [name, url] of targets) {
  describe(`API on ${name}`, () => {
    let store: Store;
    let app: ReturnType<typeof createApp>;

    beforeEach(async () => {
      store = await openStore(url);
      if (name === "postgres") {
        // Bun.SQL tagged templates; reset between tests.
        const { SQL } = await import("bun");
        const db = new SQL(url);
        await db`TRUNCATE recipes, images, plan, cooking_log RESTART IDENTITY`;
        await db.close();
      }
      app = createApp({
        store,
        apiToken: "secret",
        fetchImage: async () => ({ contentType: "image/png", bytes: png }),
        publicUrl: "https://mat.test",
      });
    });
    // Close each test's store, so Postgres connections don't pile up past max_connections.
    afterEach(async () => {
      await store.close();
    });

    const call = (method: string, path: string, body?: unknown, token = "secret") =>
      app.request(path, {
        method,
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    test("create, read, search, page", async () => {
      const res = await call("POST", "/api/recipes", soup);
      expect(res.status).toBe(201);
      const created = await res.json();
      expect(created).toMatchObject({
        id: 1,
        slug: "linsesuppe-med-sitron",
        tags: ["suppe", "vegetar"],
        url: "https://mat.test/oppskrift/linsesuppe-med-sitron",
      });
      expect(created.ingredients).toEqual([{ items: ["300 g røde linser", "1 sitron"] }]);
      expect(created.imageId).toBeString();

      const img = await app.request(`/img/${created.imageId}`);
      expect(img.headers.get("content-type")).toBe("image/png");
      expect(new Uint8Array(await img.arrayBuffer())).toEqual(png);

      const found = await (await call("GET", "/api/recipes?q=linser")).json();
      expect(found.recipes.map((r: { id: number }) => r.id)).toEqual([1]);

      const page = await app.request("/oppskrift/linsesuppe-med-sitron");
      const html = await page.text();
      expect(html).toStartWith("<!DOCTYPE html>");
      expect(html).toContain("Linsesuppe med sitron");
      expect(html).toContain('data-seconds="1200"');
      expect(html).toContain('data-qty="300"');

      expect((await app.request("/oppskrift/1")).status).toBe(301);
      expect(await (await app.request("/?q=linser")).text()).toContain("1 treff");
    });

    test("empty filtered results offer to keep the search without its tag", async () => {
      await call("POST", "/api/recipes", soup);
      const home = await (await app.request("/?tag=fisk&q=r%C3%B8de+linser&partial=1")).text();
      expect(home).toContain("Ingen treff på «røde linser» blant oppskrifter merket «fisk».");
      expect(home).toContain('href="/?q=r%C3%B8de+linser">Søk i alle oppskrifter');
    });

    test("the active tag can be removed even outside the 24 most common tags", async () => {
      for (const prefix of ["a", "b"]) {
        const tags = Array.from({ length: 12 }, (_, i) => prefix + i);
        await call("POST", "/api/recipes", { ...soup, tags });
      }
      await call("POST", "/api/recipes", { ...soup, tags: ["vegetar"] });
      const home = await (await app.request("/?tag=vegetar&q=linser")).text();
      expect(home).toContain('href="/?q=linser" aria-current="page">vegetar');
      expect(home).toContain("1 treff");
    });

    test("the method shortcut and inline timers preserve reading order without scripts", async () => {
      const step = "Kok i 20 minutter, la hvile i 1 time.";
      await call("POST", "/api/recipes", { ...soup, steps: [step] });
      const page = await (await app.request("/oppskrift/linsesuppe-med-sitron")).text();
      expect(page).toContain('href="#method-heading"');
      expect(page).toContain('id="method-heading"');
      expect(page).toContain('id="steg-1"');
      const text = page.match(/<p class="step-text">(.*?)<\/p>/)?.[1];
      expect(text?.replace(/<[^>]+>/g, "")).toBe(step);
    });

    test("writes need the token", async () => {
      expect((await call("POST", "/api/recipes", soup, "wrong")).status).toBe(401);
      expect((await call("GET", "/api/recipes", undefined, "wrong")).status).toBe(200);
    });

    test("validation errors are readable", async () => {
      const res = await call("POST", "/api/recipes", { title: "", ingredients: [], steps: [] });
      expect(res.status).toBe(400);
      expect((await res.json()).issues.join("\n")).toContain("title");
    });

    test("patch, put, slug changes and delete", async () => {
      await call("POST", "/api/recipes", soup);
      const patched = await (await call("PATCH", "/api/recipes/1", { notes: "Godt med brød." })).json();
      expect(patched.notes).toBe("Godt med brød.");
      expect(patched.ingredients).toEqual([{ items: ["300 g røde linser", "1 sitron"] }]);
      const imageId = patched.imageId;
      expect(imageId).toBeString();

      const put = await (
        await call("PUT", "/api/recipes/linsesuppe-med-sitron", { ...soup, title: "Linsesuppe", image: undefined })
      ).json();
      expect(put.slug).toBe("linsesuppe");
      expect(put.notes).toBeUndefined();
      expect(put.imageId).toBe(imageId);

      const removed = await (await call("PATCH", "/api/recipes/1", { image: null })).json();
      expect(removed.imageId).toBeUndefined();
      expect((await app.request(`/img/${imageId}`)).status).toBe(404);

      expect((await call("DELETE", "/api/recipes/linsesuppe")).status).toBe(200);
      expect((await call("GET", "/api/recipes/1")).status).toBe(404);
    });

    test("duplicate titles get unique slugs", async () => {
      await call("POST", "/api/recipes", soup);
      const second = await (await call("POST", "/api/recipes", soup)).json();
      expect(second.slug).toBe("linsesuppe-med-sitron-2");
    });

    test("week plan via API and the recipe page", async () => {
      await call("POST", "/api/recipes", soup);
      await call("POST", "/api/recipes", { ...soup, title: "Fiskegrateng" });
      expect((await call("PUT", "/api/plan/1", undefined, "wrong")).status).toBe(401);
      expect((await call("PUT", "/api/plan/finnes-ikke")).status).toBe(404);

      const added = await (await call("PUT", "/api/plan/linsesuppe-med-sitron")).json();
      expect(added).toMatchObject({ id: 1, url: "https://mat.test/oppskrift/linsesuppe-med-sitron" });
      expect(Date.parse(added.until) - Date.parse(added.addedAt)).toBe(7 * 24 * 3600 * 1000);

      const plan = await (await app.request("/api/plan")).json();
      expect(plan.days).toBe(7);
      expect(plan.plan.map((p: { id: number }) => p.id)).toEqual([1]);

      const home = await (await app.request("/")).text();
      expect(home).toContain("Denne uka");
      const search = await (await app.request("/?q=fisk")).text();
      expect(search).not.toContain("Denne uka");

      const page = await (await app.request("/oppskrift/linsesuppe-med-sitron")).text();
      expect(page).toContain('aria-pressed="true"');
      const other = await (await app.request("/oppskrift/fiskegrateng")).text();
      expect(other).toContain('aria-pressed="false"');

      // The page's button: a same-origin form post that redirects back.
      const form = (planned: string, site = "same-origin") =>
        app.request("/oppskrift/fiskegrateng/plan", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": site },
          body: `planned=${planned}`,
        });
      expect((await form("1", "cross-site")).status).toBe(403);
      const posted = await form("1");
      expect(posted.status).toBe(303);
      expect(posted.headers.get("location")).toBe("/oppskrift/fiskegrateng");
      expect((await (await app.request("/api/plan")).json()).plan).toHaveLength(2);
      await form("0");

      expect(await (await call("DELETE", "/api/plan/1")).json()).toEqual({ id: 1, removed: true });
      expect((await (await app.request("/api/plan")).json()).plan).toEqual([]);
      expect(await (await app.request("/")).text()).not.toContain("Denne uka");

      // Deleting a recipe takes it off the plan.
      await call("PUT", "/api/plan/2");
      await call("DELETE", "/api/recipes/2");
      expect((await (await app.request("/api/plan")).json()).plan).toEqual([]);
    });

    test("week plan entries expire", async () => {
      await call("POST", "/api/recipes", soup);
      await store.addToPlan(1);
      expect(await store.listPlan(new Date(Date.now() - 1000).toISOString())).toHaveLength(1);
      expect(await store.listPlan(new Date(Date.now() + 1000).toISOString())).toEqual([]);
      expect((await (await app.request("/api/plan")).json()).plan).toEqual([]);
    });

    test("cooking log: entries are added, listed newest first and removed", async () => {
      await call("POST", "/api/recipes", soup);
      expect((await call("POST", "/api/recipes/1/log", { text: "Hei" }, "wrong")).status).toBe(401);
      expect((await call("POST", "/api/recipes/finnes-ikke/log", { text: "Hei" })).status).toBe(404);
      const blank = await call("POST", "/api/recipes/1/log", { text: "  " });
      expect(blank.status).toBe(400);
      expect((await blank.json()).error).toBe("Ugyldig loggføring");
      expect((await call("POST", "/api/recipes/1/log", { text: "Hei", date: "19.12.2026" })).status).toBe(400);

      const first = await call("POST", "/api/recipes/linsesuppe-med-sitron/log", {
        text: "Doblet porsjonen. Trengte 5 minutter ekstra.",
        date: "2026-11-02",
      });
      expect(first.status).toBe(201);
      expect(await first.json()).toMatchObject({
        id: 1,
        recipeId: 1,
        date: "2026-11-02",
        text: "Doblet porsjonen. Trengte 5 minutter ekstra.",
      });
      const today = await (await call("POST", "/api/recipes/1/log", { text: "Mer sitron til slutt." })).json();
      expect(today.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await call("POST", "/api/recipes/1/log", { text: "Prøvde gule linser.", date: "2026-11-20" });

      const log = await (await app.request("/api/recipes/linsesuppe-med-sitron/log")).json();
      expect(log.log.map((e: { text: string }) => e.text)).toEqual([
        "Mer sitron til slutt.",
        "Prøvde gule linser.",
        "Doblet porsjonen. Trengte 5 minutter ekstra.",
      ]);

      expect((await call("DELETE", "/api/recipes/1/log/3", undefined, "wrong")).status).toBe(401);
      expect(await (await call("DELETE", "/api/recipes/1/log/3")).json()).toEqual({ deleted: 3 });
      expect((await call("DELETE", "/api/recipes/1/log/3")).status).toBe(404);
      expect((await (await app.request("/api/recipes/1/log")).json()).log).toHaveLength(2);
    });

    test("cooking log on the recipe page, in the export, and gone with the recipe", async () => {
      await call("POST", "/api/recipes", soup);
      expect(await (await app.request("/oppskrift/linsesuppe-med-sitron")).text()).not.toContain("Historikk");

      await call("POST", "/api/recipes/1/log", { text: "Doblet porsjonen.", date: "2026-11-02" });
      await call("POST", "/api/recipes/1/log", { text: "Litt <mer> sitron.", date: "2026-12-19" });
      const page = await (await app.request("/oppskrift/linsesuppe-med-sitron")).text();
      expect(page).toContain("Historikk");
      expect(page).toContain('<time datetime="2026-12-19">19. desember 2026</time>');
      expect(page).toContain("Litt &lt;mer&gt; sitron.");
      expect(page.indexOf("Litt &lt;mer&gt;")).toBeLessThan(page.indexOf("Doblet porsjonen."));

      const exported = await (await app.request("/api/export")).json();
      expect(exported.recipes[0].log.map((e: { date: string }) => e.date)).toEqual(["2026-12-19", "2026-11-02"]);

      await call("DELETE", "/api/recipes/1");
      await call("POST", "/api/recipes", soup);
      expect((await (await app.request("/api/recipes/linsesuppe-med-sitron/log")).json()).log).toEqual([]);
    });

    test("raw image upload", async () => {
      await call("POST", "/api/recipes", { ...soup, image: undefined });
      const res = await app.request("/api/recipes/1/image", {
        method: "PUT",
        headers: { "content-type": "image/png", authorization: "Bearer secret" },
        body: png,
      });
      expect(res.status).toBe(200);
      expect((await res.json()).imageId).toBeString();
    });
  });
}
