import { expect, test } from "bun:test";
import { createApp } from "../src/app";
import { buildInfoFromEnv, formatBuildTime } from "../src/build-info";
import { openStore } from "../src/db";

test("reads commit and time from the environment, ignoring placeholders", () => {
  expect(buildInfoFromEnv({ SOURCE_COMMIT: "4FA2616abc", SOURCE_COMMIT_TIME: "2026-12-19T14:03:00+01:00" })).toEqual({
    commit: "4fa2616abc",
    committedAt: "2026-12-19T13:03:00.000Z",
  });
  expect(buildInfoFromEnv({ SOURCE_COMMIT: "unknown", SOURCE_COMMIT_TIME: "" })).toEqual({
    commit: undefined,
    committedAt: undefined,
  });
});

test("formats the commit time in Norwegian time", () => {
  expect(formatBuildTime("2026-12-19T13:03:00.000Z")).toBe("19. desember 2026 kl. 14:03");
  expect(formatBuildTime("2026-07-01T10:00:00.000Z")).toBe("1. juli 2026 kl. 12:00");
});

test("front page and health show the deployed commit", async () => {
  const store = await openStore("sqlite::memory:");
  const commit = "4fa2616000000000000000000000000000000000";
  const app = createApp({ store, build: { commit, committedAt: "2026-12-19T13:03:00.000Z" } });
  const html = await (await app.request("/")).text();
  expect(html).toContain(`https://github.com/Shtian/mat/commit/${commit}`);
  expect(html).toContain("<code>4fa2616</code>");
  expect(html).toContain("19. desember 2026 kl. 14:03");
  const health = await (await app.request("/api/health")).json();
  expect(health).toMatchObject({ status: "ok", commit, committedAt: "2026-12-19T13:03:00.000Z" });

  const bare = await (await createApp({ store }).request("/")).text();
  expect(bare).not.toContain("build-note");
  await store.close();
});
