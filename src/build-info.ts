/** Which commit the running server was built from, baked into the image by CI. */
export type BuildInfo = {
  /** Full git SHA. */
  commit?: string;
  /** Commit time, ISO 8601. */
  committedAt?: string;
};

export function buildInfoFromEnv(env: Record<string, string | undefined> = process.env): BuildInfo {
  const commit = env.SOURCE_COMMIT?.trim();
  const committedAt = env.SOURCE_COMMIT_TIME?.trim();
  return {
    commit: commit && /^[0-9a-f]{7,40}$/i.test(commit) ? commit.toLowerCase() : undefined,
    committedAt: committedAt && !Number.isNaN(Date.parse(committedAt)) ? new Date(committedAt).toISOString() : undefined,
  };
}

const osloTime = new Intl.DateTimeFormat("nb-NO", {
  timeZone: "Europe/Oslo",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "19. desember 2026 kl. 14:03", in Norwegian time. */
export function formatBuildTime(iso: string): string {
  return osloTime.format(new Date(iso));
}
