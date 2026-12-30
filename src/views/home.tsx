import type { FC } from "hono/jsx";
import { type BuildInfo, formatBuildTime } from "../build-info";
import { entryNumber, formatMinutes, type Recipe, totalMinutes } from "../recipe";
import { fold } from "../search";
import { decimalFor, type WeekRecipe } from "../share";
import { Icon } from "./icons";
import { Layout, Masthead } from "./layout";

type HomeProps = {
  assetVersion: string;
  build?: BuildInfo;
  results: Recipe[];
  plan: Recipe[];
  total: number;
  tags: Array<[string, number]>;
  q: string;
  tag: string;
};

function tagHref(tag: string, q: string): string {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (tag) p.set("tag", tag);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

const Entry: FC<{ r: Recipe }> = ({ r }) => {
  const min = totalMinutes(r);
  return (
    <li>
      <a class="entry" href={`/oppskrift/${r.slug}`}>
        <span class="entry-nr">{entryNumber(r.id)}</span>
        <span class="entry-main">
          <span class="entry-title">{r.title}</span>
          {r.description ? <span class="entry-desc">{r.description}</span> : null}
        </span>
        {min ? (
          <span class="entry-time">
            <Icon name="clock" size={15} />
            {formatMinutes(min)}
          </span>
        ) : null}
        {r.imageId ? (
          <img class="entry-thumb" src={`/img/${r.imageId}`} alt="" loading="lazy" width="64" height="64" />
        ) : (
          <span class="entry-thumb entry-thumb-empty" aria-hidden="true" />
        )}
      </a>
    </li>
  );
};

const weekRecipe = (r: Recipe): WeekRecipe => ({
  id: r.id,
  servings: r.servings,
  ingredients: r.ingredients,
  decimal: decimalFor(r.language),
});

function firstLetter(title: string): string {
  const c = title.trim().charAt(0).toUpperCase();
  if (/[A-ZÆØÅ]/.test(c)) return c;
  const folded = fold(c).toUpperCase();
  return /[A-Z]/.test(folded) ? folded : "#";
}

export const Results: FC<{ results: Recipe[]; plan: Recipe[]; total: number; q: string; tag: string }> = ({
  results,
  plan,
  total,
  q,
  tag,
}) => {
  if (total === 0) {
    return (
      <div class="empty">
        <p class="empty-lead">Samlingen er tom.</p>
        <p>
          Be en agent om å lagre en oppskrift, for eksempel «Lagre denne i Mat:» etterfulgt av en lenke, et bilde eller
          tekst. Agenten finner veiledningen på <a href="/api">/api</a>.
        </p>
      </div>
    );
  }
  if (q || tag) {
    if (results.length === 0) {
      return (
        <div class="empty">
          <p class="empty-lead">
            {q && tag
              ? `Ingen treff på «${q}» blant oppskrifter merket «${tag}».`
              : `Ingen oppskrifter passer ${q ? `«${q}»` : `merket «${tag}»`}.`}
          </p>
          <p>
            {q && tag ? <a href={tagHref("", q)}>Søk i alle oppskrifter</a> : <a href="/">Vis alle oppskriftene</a>}
          </p>
        </div>
      );
    }
    return (
      <section aria-labelledby="hits">
        <h2 id="hits" class="hits">
          {results.length === 1 ? "1 treff" : `${results.length} treff`}
        </h2>
        <ol class="entries">
          {results.map((r) => (
            <Entry r={r} />
          ))}
        </ol>
      </section>
    );
  }
  const sorted = [...results].sort((a, b) => a.title.localeCompare(b.title, "nb"));
  const groups = new Map<string, Recipe[]>();
  for (const r of sorted) {
    const l = firstLetter(r.title);
    groups.set(l, [...(groups.get(l) ?? []), r]);
  }
  return (
    <>
      {plan.length ? (
        <section class="week" aria-labelledby="week-heading">
          <h2 id="week-heading" class="week-heading">
            Denne uka
          </h2>
          <ol class="entries">
            {plan.map((r) => (
              <Entry r={r} />
            ))}
          </ol>
          <div class="shopping">
            <button type="button" class="quiet-button" data-copy-week={JSON.stringify(plan.map(weekRecipe))}>
              <Icon name="copy" size={16} />
              Kopier handleliste
            </button>
            <p class="action-status" role="status" />
          </div>
        </section>
      ) : null}
      {[...groups].map(([letter, rs]) => (
        <section class="letter-group" aria-label={letter}>
          <h2 class="letter" aria-hidden="true">
            {letter}
          </h2>
          <ol class="entries">
            {rs.map((r) => (
              <Entry r={r} />
            ))}
          </ol>
        </section>
      ))}
    </>
  );
};

// The deployed commit and when it was made, so the owner can tell which version is live.
const BuildNote: FC<{ build?: BuildInfo }> = ({ build }) => {
  if (!build?.commit) return null;
  const short = build.commit.slice(0, 7);
  return (
    <footer class="build-note">
      Versjon{" "}
      <a href={`https://github.com/Shtian/mat/commit/${build.commit}`}>
        <code>{short}</code>
      </a>
      {build.committedAt ? (
        <>
          {" fra "}
          <time datetime={build.committedAt}>{formatBuildTime(build.committedAt)}</time>
        </>
      ) : null}
    </footer>
  );
};

export const Home: FC<HomeProps> = ({ assetVersion, build, results, plan, total, tags, q, tag }) => (
  <Layout title="Mat" description="Oppskriftene våre" assetVersion={assetVersion} bodyClass="page-index">
    <Masthead>
      <span class="masthead-note">{total === 1 ? "1 oppskrift" : `${total} oppskrifter`}</span>
    </Masthead>
    <main class="index">
      <h1 class="visually-hidden">Oppskrifter</h1>
      <form class="finder" role="search" action="/" method="get" data-live-search>
        <label for="q" class="visually-hidden">
          Søk i oppskriftene
        </label>
        <Icon name="search" size={22} />
        <input
          id="q"
          name="q"
          type="search"
          value={q}
          placeholder="Søk på rett eller råvare"
          autocomplete="off"
          enterkeyhint="search"
        />
        <button class="clear-search" type="button" aria-label="Tøm søket" hidden>
          <Icon name="x" />
        </button>
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
      </form>
      {tags.length ? (
        <nav class="tags" aria-label="Merkelapper">
          <a href={tagHref("", q)} aria-current={tag ? undefined : "page"}>
            Alle
          </a>
          {tags.map(([t, n], i) => (
            <>
              {i === 5 && tags.length > 7 ? (
                <button type="button" class="more-tags" aria-expanded="false" hidden>
                  Flere merker
                  <Icon name="down" size={16} />
                </button>
              ) : null}
              <a href={tagHref(t === tag ? "" : t, q)} aria-current={t === tag ? "page" : undefined}>
                {t}
                <span class="tag-count">{n}</span>
              </a>
            </>
          ))}
        </nav>
      ) : null}
      <p class="search-status" role="status"></p>
      <div id="results">
        <Results results={results} plan={plan} total={total} q={q} tag={tag} />
      </div>
    </main>
    <BuildNote build={build} />
  </Layout>
);
