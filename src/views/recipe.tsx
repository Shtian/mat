import type { FC } from "hono/jsx";
import type { LogEntry } from "../db";
import { parseIngredient, scaleIngredient } from "../quantity";
import { entryNumber, formatMinutes, type Recipe, totalMinutes } from "../recipe";
import { decimalFor, type ShareRecipe } from "../share";
import { findTimers } from "../timers";
import { Icon } from "./icons";
import { Layout, Masthead } from "./layout";

const dateFormat = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric" });
// Log dates are calendar days (YYYY-MM-DD), so format them without shifting time zones.
const dayFormat = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function hostOf(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

const Ingredient: FC<{ line: string; decimal: string }> = ({ line, decimal }) => {
  const p = parseIngredient(line);
  return (
    <li>
      <label class="ingredient">
        <input type="checkbox" class="ingredient-check" />
        <span class="tick" aria-hidden="true">
          <Icon name="check" size={16} />
        </span>
        <span class="item">
          {p.qty !== null && (
            <>
              <span class="amount">
                <span
                  class="qty"
                  data-qty={p.qty}
                  data-qty-max={p.qtyMax ?? undefined}
                  data-unit={p.unit || undefined}
                >
                  {scaleIngredient(p, 1, decimal)}
                </span>
                {p.unit && <span class="unit"> {p.unit}</span>}
              </span>{" "}
            </>
          )}
          <span class="name">{p.qty === null ? line : p.name}</span>
        </span>
      </label>
    </li>
  );
};

const StepText: FC<{ text: string; label: string }> = ({ text, label }) => {
  const segments = findTimers(text);
  return (
    <p class="step-text">
      {segments.map((seg, i) => {
        if (!("seconds" in seg)) return seg.text;
        // Keep punctuation with the inline control when a line wraps.
        const next = segments[i + 1];
        const punctuation = next?.text.match(/^[.,;:!?…)]+/)?.[0] ?? "";
        if (next) next.text = next.text.slice(punctuation.length);
        return (
          <span class="duration">
            <button type="button" class="timer-link" data-seconds={seg.seconds} data-label={label}>
              <Icon name="clock" size={16} />
              {seg.text}
            </button>
            {punctuation}
          </span>
        );
      })}
    </p>
  );
};

const Notes: FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/\n\s*\n/).map((block) => {
      const lines = block.split("\n").map((l) => l.trim());
      if (lines.every((l) => /^[-*•]\s+/.test(l))) {
        return (
          <ul>
            {lines.map((l) => (
              <li>{l.replace(/^[-*•]\s+/, "")}</li>
            ))}
          </ul>
        );
      }
      return <p>{lines.join(" ")}</p>;
    })}
  </>
);

const CookingLog: FC<{ entries: LogEntry[] }> = ({ entries }) => (
  <section class="notes cooking-log" aria-labelledby="log-heading">
    <h2 id="log-heading">Historikk</h2>
    <ol class="log">
      {entries.map((e) => (
        <li>
          <time datetime={e.date}>{dayFormat.format(new Date(`${e.date}T00:00:00Z`))}</time>
          <Notes text={e.text} />
        </li>
      ))}
    </ol>
  </section>
);

export const RecipePage: FC<{ assetVersion: string; recipe: Recipe; planned: boolean; log: LogEntry[] }> = ({
  assetVersion,
  recipe: r,
  planned,
  log,
}) => {
  const decimal = decimalFor(r.language);
  const min = totalMinutes(r);
  const t = r.times;
  const timeDetail =
    t?.prep && t?.cook ? `${formatMinutes(t.prep)} forberedelse, ${formatMinutes(t.cook)} steking og koking` : "";
  const host = r.source?.name || hostOf(r.source?.url);
  const share: ShareRecipe = {
    title: r.title,
    description: r.description,
    time: min ? formatMinutes(min) : undefined,
    servings: r.servings,
    servingsUnit: r.servingsUnit,
    ingredients: r.ingredients,
    steps: r.steps,
    notes: r.notes,
    source: [r.source?.name, r.source?.url].filter(Boolean).join(", ") || undefined,
    decimal,
  };
  let stepNo = 0;
  const totalSteps = r.steps.reduce((n, g) => n + g.items.length, 0);

  return (
    <Layout title={`${r.title} · Mat`} description={r.description} assetVersion={assetVersion} bodyClass="page-recipe">
      <Masthead back>
        {totalSteps ? (
          <a class="method-jump" href="#method-heading">
            <span>Til fremgangsmåten</span>
            <Icon name="down" size={16} />
          </a>
        ) : null}
      </Masthead>
      <main
        class="recipe"
        data-recipe-id={r.id}
        data-updated={r.updatedAt}
        data-decimal={decimal}
        data-share-recipe={JSON.stringify(share)}
      >
        <header class={r.imageId ? "recipe-head has-photo" : "recipe-head"}>
          <div class="recipe-title">
            <h1>{r.title}</h1>
            {r.description ? <p class="lede">{r.description}</p> : null}
            <dl class="facts">
              <div>
                <dt>Nr.</dt>
                <dd class="num">{entryNumber(r.id)}</dd>
              </div>
              {min ? (
                <div title={timeDetail || undefined}>
                  <dt>Tid</dt>
                  <dd>{formatMinutes(min)}</dd>
                </div>
              ) : null}
              {r.servings ? (
                <div>
                  <dt>Gir</dt>
                  <dd data-yield>
                    {r.servings} {r.servingsUnit ?? "porsjoner"}
                  </dd>
                </div>
              ) : null}
              {host ? (
                <div>
                  <dt>Kilde</dt>
                  <dd>
                    {r.source?.url ? (
                      <a href={r.source.url} rel="noopener noreferrer" target="_blank">
                        {host}
                        <Icon name="external" size={14} />
                      </a>
                    ) : (
                      host
                    )}
                  </dd>
                </div>
              ) : null}
            </dl>
            {timeDetail ? <p class="time-detail">{timeDetail}</p> : null}
            {r.tags?.length ? (
              <ul class="recipe-tags" aria-label="Merkelapper">
                {r.tags.map((tag) => (
                  <li>
                    <a href={`/?tag=${encodeURIComponent(tag)}`}>{tag}</a>
                  </li>
                ))}
              </ul>
            ) : null}
            <div class="recipe-actions">
              <form class="plan-form" method="post" action={`/oppskrift/${r.slug}/plan`}>
                <input type="hidden" name="planned" value={planned ? "0" : "1"} />
                <button type="submit" class="plan-toggle" aria-pressed={planned ? "true" : "false"}>
                  <span class="tick" aria-hidden="true">
                    <Icon name="check" size={16} />
                  </span>
                  Skal lages denne uka
                </button>
              </form>
              <button type="button" class="quiet-button" data-share>
                <Icon name="share" size={16} />
                <span>Del oppskriften</span>
              </button>
              <p class="action-status" role="status" data-share-status />
            </div>
          </div>
          {r.imageId ? (
            <figure class="recipe-photo">
              <img src={`/img/${r.imageId}`} alt={r.imageAlt ?? ""} width="1200" height="900" />
            </figure>
          ) : null}
        </header>

        <div class="recipe-body">
          <section class="ingredients" aria-labelledby="ingredients-heading">
            <div class="section-head">
              <h2 id="ingredients-heading">Ingredienser</h2>
              {totalSteps ? (
                <a class="method-jump" href="#method-heading">
                  <span>Til stegene</span>
                  <Icon name="down" size={16} />
                </a>
              ) : null}
            </div>
            {r.ingredients.map((g) => (
              <div class="group">
                {g.section ? <h3>{g.section}</h3> : null}
                <ul class="ingredient-list">
                  {g.items.map((line) => (
                    <Ingredient line={line} decimal={decimal} />
                  ))}
                </ul>
              </div>
            ))}
            {r.ingredients.length ? (
              <div class="shopping">
                <button type="button" class="quiet-button" data-copy-shopping>
                  <Icon name="copy" size={16} />
                  Kopier handleliste
                </button>
                <p class="action-status" role="status" data-shopping-status />
              </div>
            ) : null}
          </section>

          <section class="method" aria-labelledby="method-heading">
            <div class="section-head">
              <h2 id="method-heading">Fremgangsmåte</h2>
              {r.ingredients.length ? (
                <a class="method-jump to-ingredients" href="#ingredients-heading">
                  <span>Ingredienser</span>
                  <Icon name="down" size={16} />
                </a>
              ) : null}
            </div>
            {r.steps.map((g) => (
              <div class="group">
                {g.section ? <h3>{g.section}</h3> : null}
                <ol class="steps" start={stepNo + 1}>
                  {g.items.map((text) => {
                    stepNo += 1;
                    const n = stepNo;
                    return (
                      <li class="step" id={`steg-${n}`} data-step={n}>
                        <button
                          type="button"
                          class="step-mark"
                          aria-label={`Steg ${n} av ${totalSteps}: marker som pågående`}
                          aria-pressed="false"
                        >
                          <span class="step-no">{n}</span>
                          <Icon name="check" size={18} class="step-done" />
                          <Icon name="flag" size={18} class="step-flag" />
                        </button>
                        <StepText text={text} label={`Steg ${n}`} />
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
            <button type="button" class="quiet-button" data-reset hidden>
              <Icon name="reset" size={16} />
              <span>Nullstill fremdrift</span>
            </button>
            <span class="visually-hidden" data-progress-status role="status" />
          </section>
        </div>

        {r.notes ? (
          <section class="notes" aria-labelledby="notes-heading">
            <h2 id="notes-heading">Notater</h2>
            <Notes text={r.notes} />
          </section>
        ) : null}

        {log.length ? <CookingLog entries={log} /> : null}

        <footer class="recipe-foot">
          <p>
            Lagt til {dateFormat.format(new Date(r.createdAt))}
            {r.updatedAt.slice(0, 10) !== r.createdAt.slice(0, 10)
              ? `, endret ${dateFormat.format(new Date(r.updatedAt))}`
              : ""}
          </p>
          <button type="button" class="quiet-button" data-print>
            <Icon name="print" size={16} />
            Skriv ut
          </button>
        </footer>

        <div class="cookbar" role="region" aria-label="Matlaging">
          <div class="cookbar-row">
            <div class="stepper" data-stepper data-servings={r.servings ?? undefined} data-unit={r.servingsUnit}>
              <button type="button" class="icon-button" data-step-servings="-1" aria-label="Færre porsjoner">
                <Icon name="minus" />
              </button>
              <output class="stepper-value" aria-live="polite">
                {r.servings ? `${r.servings} ${r.servingsUnit ?? "porsjoner"}` : "Mengde ×1"}
              </output>
              <button type="button" class="icon-button" data-step-servings="1" aria-label="Flere porsjoner">
                <Icon name="plus" />
              </button>
            </div>
            <div class="timers" data-timers hidden>
              <button type="button" class="quiet-button" data-undo-timer hidden>
                <Icon name="reset" size={16} />
                Angre stopp
              </button>
            </div>
            <span class="visually-hidden" role="status" data-timer-status />
            <button type="button" class="wake-toggle" data-wake aria-pressed="false" hidden>
              <span class="switch" aria-hidden="true" />
              <span class="wake-long">Hold skjermen på</span>
              <span class="wake-short">Skjerm på</span>
            </button>
            <p role="status" class="wake-status"></p>
          </div>
          <p class="timer-note">Hold oppskriften åpen for å få varsel.</p>
        </div>
      </main>
    </Layout>
  );
};
