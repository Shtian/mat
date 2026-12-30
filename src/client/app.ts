// Browser enhancements. Every page reads without this script; it adds live
// search, cook-mode state, scaling, timers and keeping the screen on.

import { iconPaths } from "../icon-paths";
import { type ParsedIngredient, scaleIngredient } from "../quantity";
import { formatServings, recipeText, type ShareRecipe, type ShoppingPart, shoppingList, type WeekRecipe } from "../share";

const $ = <T extends Element>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

function icon(name: string, size = 16): string {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? ""}</svg>`;
}

function storage<T>(key: string, fallback: T): { get(): T; set(v: T): void } {
  return {
    get() {
      try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
      } catch {
        return fallback;
      }
    },
    set(v) {
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        // Private mode or full storage: state just won't survive a reload.
      }
    },
  };
}

// ---------- Index: live search ----------

function liveSearch() {
  const form = $<HTMLFormElement>("[data-live-search]");
  const results = $<HTMLElement>("#results");
  if (!form || !results) return;
  const input = $<HTMLInputElement>("input[name=q]", form);
  if (!input) return;
  const more = $<HTMLButtonElement>(".more-tags");
  if (more) {
    more.hidden = false;
    more.addEventListener("click", () => {
      const expanded = more.getAttribute("aria-expanded") === "true";
      more.setAttribute("aria-expanded", String(!expanded));
      more.firstChild!.textContent = expanded ? "Flere merker" : "Færre merker";
    });
  }

  const clear = $<HTMLButtonElement>(".clear-search", form);
  if (clear) {
    clear.hidden = !input.value;
    clear.addEventListener("click", () => {
      input.value = "";
      input.focus();
      input.dispatchEvent(new Event("input"));
    });
  }

  const status = $<HTMLElement>(".search-status")!;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    controller?.abort();
    if (clear) clear.hidden = !input.value;
    const params = new URLSearchParams(new FormData(form) as unknown as Record<string, string>);
    const q = input.value.trim();
    if (q) params.set("q", q);
    else params.delete("q");
    for (const a of $$<HTMLAnchorElement>(".tags a")) {
      const u = new URL(a.href);
      if (q) u.searchParams.set("q", q);
      else u.searchParams.delete("q");
      a.href = u.pathname + u.search;
    }

    timer = setTimeout(async () => {
      const qs = params.toString();
      history.replaceState(null, "", qs ? `/?${qs}` : "/");
      controller = new AbortController();
      const { signal } = controller;
      params.set("partial", "1");
      results.setAttribute("aria-busy", "true");
      const pending = setTimeout(() => {
        status.classList.remove("visually-hidden");
        status.textContent = "Søker …";
      }, 350);
      try {
        const res = await fetch(`/?${params}`, { signal });
        if (!res.ok) throw new Error();
        const html = await res.text();
        if (signal.aborted) return;
        results.innerHTML = html;
        results.hidden = false;
        status.classList.add("visually-hidden");
        status.textContent = $(".hits, .empty-lead", results)?.textContent ?? "Alle oppskrifter";
      } catch {
        if (signal.aborted) return;
        results.hidden = true;
        status.classList.remove("visually-hidden");
        status.textContent = "Kunne ikke hente oppskriftene. Trykk på søk eller Enter for å prøve igjen.";
      } finally {
        clearTimeout(pending);
        results.removeAttribute("aria-busy");
      }
    }, 140);
  });
}

// ---------- Recipe page ----------

type CookState = {
  /** The ingredient lines `checked` points into, so an edited recipe drops old ticks. */
  ingredients: string;
  checked: number[];
  current: number | null;
  servings: number | null;
  timers: Array<{ id: number; label: string; text: string; end: number; seconds: number }>;
  savedAt: number;
};

const STATE_TTL = 12 * 3600 * 1000;

const cookStore = (id: string | number | undefined) => storage<CookState | null>(`mat:recipe:${id}`, null);

const ingredientKey = (r: Pick<ShareRecipe, "ingredients">) => JSON.stringify(r.ingredients.flatMap((g) => g.items));

/** What was ticked, flagged and scaled on a recipe page, unless it has gone stale. */
function savedCookState(id: string | number | undefined, recipe: Pick<ShareRecipe, "ingredients">): CookState | null {
  const saved = cookStore(id).get();
  if (!saved || Date.now() - saved.savedAt >= STATE_TTL) return null;
  const ingredients = ingredientKey(recipe);
  return saved.ingredients === ingredients ? saved : { ...saved, ingredients, checked: [] };
}

/** Without a servings count on the recipe, the stepper stores a multiplier instead. */
const scaleFactor = (servings: number | null, base: number | null) => (base ? (servings ?? base) / base : (servings ?? 1));

function recipePage() {
  const main = $<HTMLElement>("main.recipe");
  if (!main) return;
  const back = $<HTMLAnchorElement>(".wordmark");
  const from = document.referrer && new URL(document.referrer);
  if (back && from && from.origin === location.origin && from.pathname === "/") {
    back.href = "/" + from.search;
  }
  const id = main.dataset.recipeId;
  const bar = $<HTMLElement>(".cookbar");
  if (bar && "ResizeObserver" in window) {
    new ResizeObserver(() => {
      document.documentElement.style.scrollPaddingBottom = `${bar.offsetHeight + 8}px`;
    }).observe(bar);
  }
  const recipe = JSON.parse(main.dataset.shareRecipe!) as ShareRecipe;
  const store = cookStore(id);
  const fresh: CookState = {
    ingredients: ingredientKey(recipe),
    checked: [],
    current: null,
    servings: null,
    timers: [],
    savedAt: Date.now(),
  };
  const state: CookState = { ...fresh, ...savedCookState(id, recipe) };
  const save = () => {
    state.savedAt = Date.now();
    store.set(state);
    updateReset();
  };

  const progress = $<HTMLElement>("[data-progress-status]")!;
  let previous: Pick<CookState, "current" | "checked"> | null = null;

  // Ingredients check-off
  const checks = $$<HTMLInputElement>(".ingredient-check");
  checks.forEach((box, i) => {
    box.checked = state.checked.includes(i);
    box.addEventListener("change", () => {
      previous = null;
      state.checked = checks.flatMap((b, j) => (b.checked ? [j] : []));
      save();
    });
  });

  // Steps: tap to plant the flag; tap the flagged step to finish it.
  const steps = $$<HTMLLIElement>(".step");
  const jump = $<HTMLAnchorElement>(".masthead .method-jump");
  const resume = $<HTMLAnchorElement>(".ingredients .method-jump");
  const renderSteps = () => {
    const current = state.current && steps[state.current - 1];
    if (jump) {
      jump.href = current ? `#${current.id}` : "#method-heading";
      $("span", jump)!.textContent = current ? `Fortsett på steg ${state.current}` : "Til fremgangsmåten";
    }
    if (resume) {
      resume.href = current ? `#${current.id}` : "#method-heading";
      $("span", resume)!.textContent = current ? `Til steg ${state.current}` : "Til stegene";
    }
    for (const li of steps) {
      const n = Number(li.dataset.step);
      const done = state.current !== null && n < state.current;
      const current = state.current === n;
      li.classList.toggle("is-done", done);
      li.classList.toggle("is-current", current);
      const mark = $<HTMLButtonElement>(".step-mark", li);
      if (mark) {
        mark.setAttribute("aria-pressed", String(current));
        const label = mark.getAttribute("aria-label")?.split(":")[0] ?? `Steg ${n}`;
        mark.setAttribute(
          "aria-label",
          `${label}: ${current ? "pågår, trykk når ferdig" : done ? "ferdig" : "marker som pågående"}`,
        );
      }
    }
  };
  const selectStep = (n: number, keyboard = false) => {
    previous = null;
    const advancing = state.current === n;
    state.current = advancing ? n + 1 : n;
    renderSteps();
    save();
    const step = steps[state.current - 1];
    if (!step) {
      progress.textContent = "Alle steg er ferdige.";
      return;
    }
    progress.textContent = "";
    if (!advancing) return;
    if (keyboard) $<HTMLButtonElement>(".step-mark", step)?.focus({ preventScroll: true });
    const rect = step.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > (bar?.getBoundingClientRect().top ?? innerHeight)) {
      step.scrollIntoView({ block: "start" });
    }
  };
  for (const li of steps) {
    const n = Number(li.dataset.step);
    $<HTMLButtonElement>(".step-mark", li)?.addEventListener("click", (e) => selectStep(n, e.detail === 0));
    $(".step-text", li)?.addEventListener("click", (e) => {
      if ((e.target as Element).closest("button, a")) return;
      if (window.getSelection()?.toString()) return;
      selectStep(n);
    });
  }
  renderSteps();

  // Servings
  const stepper = $<HTMLElement>("[data-stepper]");
  const output = $<HTMLOutputElement>(".stepper-value");
  const base = Number(stepper?.dataset.servings) || null;
  const yieldFact = $<HTMLElement>("[data-yield]");
  const controls = $$<HTMLButtonElement>("[data-step-servings]");
  const decimal = main.dataset.decimal ?? ",";
  const MULTIPLIERS = [0.5, 1, 1.5, 2, 3, 4];
  const qtys = $$<HTMLElement>(".qty[data-qty]").map((el) => ({
    el,
    p: {
      qty: Number(el.dataset.qty),
      qtyMax: el.dataset.qtyMax ? Number(el.dataset.qtyMax) : null,
      unit: el.dataset.unit ?? "",
      name: "",
    } satisfies ParsedIngredient,
  }));
  const scale = () => scaleFactor(state.servings, base);
  const renderServings = () => {
    const factor = scale();
    if (base) {
      const value = formatServings(state.servings ?? base, stepper?.dataset.unit);
      if (output) output.textContent = value;
      if (yieldFact) yieldFact.textContent = value;
    } else {
      if (output) output.textContent = `Mengde ×${String(factor).replace(".", ",")}`;
    }
    for (const { el, p } of qtys) el.textContent = scaleIngredient(p, factor, decimal);
    main.classList.toggle("is-scaled", factor !== 1);
    for (const btn of controls) {
      const less = btn.dataset.stepServings === "-1";
      btn.disabled = base
        ? less && (state.servings ?? base) <= 1
        : factor === (less ? MULTIPLIERS[0] : MULTIPLIERS.at(-1));
    }
  };
  for (const btn of controls) {
    btn.addEventListener("click", () => {
      const dir = Number(btn.dataset.stepServings);
      if (base) {
        state.servings = Math.max(1, (state.servings ?? base) + dir);
      } else {
        const i = MULTIPLIERS.indexOf(state.servings ?? 1);
        state.servings = MULTIPLIERS[Math.min(MULTIPLIERS.length - 1, Math.max(0, i + dir))] ?? 1;
      }
      renderServings();
      save();
    });
  }
  renderServings();

  // Reset
  const reset = $<HTMLButtonElement>("[data-reset]");
  function updateReset() {
    if (!reset) return;
    reset.hidden = !(previous || state.checked.length || state.current !== null);
    $("span", reset)!.textContent = previous ? "Angre nullstilling" : "Nullstill fremdrift";
  }
  reset?.addEventListener("click", () => {
    if (previous) {
      Object.assign(state, previous);
      previous = null;
      progress.textContent = "Fremdriften er gjenopprettet.";
    } else {
      previous = { checked: state.checked, current: state.current };
      state.checked = [];
      state.current = null;
      progress.textContent = "Avkryssinger og flagg er fjernet.";
    }
    checks.forEach((box, i) => {
      box.checked = state.checked.includes(i);
    });
    renderSteps();
    save();
  });
  updateReset();

  $("[data-print]")?.addEventListener("click", () => window.print());

  sharing(recipe, state, scale);
  timers(state, save);
  wakeLock();
}

// ---------- Share and shopping list ----------

async function copy(text: string, status: HTMLElement, done: string) {
  status.textContent = "";
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = done;
  } catch {
    status.textContent = "Nettleseren tillot ikke kopiering.";
  }
}

async function copyShoppingList(parts: ShoppingPart[], status: HTMLElement) {
  const items = shoppingList(parts);
  if (!items.length) {
    status.textContent = "Alt er krysset av, så det er ingenting å kopiere.";
    return;
  }
  const count = `${items.length} ${items.length === 1 ? "ingrediens" : "ingredienser"}`;
  const skipped = parts.some((p) => p.skip.length) ? " Avkryssede er utelatt." : "";
  await copy(items.join("\n"), status, `${count} kopiert.${skipped}`);
}

// The front page list uses the servings and ticks saved on each recipe page.
// Delegated, since live search replaces the results.
function weekShopping() {
  $("#results")?.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-copy-week]");
    if (!btn) return;
    const recipes = JSON.parse(btn.dataset.copyWeek!) as WeekRecipe[];
    const parts = recipes.map((recipe) => {
      const saved = savedCookState(recipe.id, recipe);
      return {
        recipe,
        factor: scaleFactor(saved?.servings ?? null, recipe.servings ?? null),
        skip: saved?.checked ?? [],
      };
    });
    void copyShoppingList(parts, btn.nextElementSibling as HTMLElement);
  });
}

// Plain text: the site is only reachable on the owner's network, so
// a link would be useless to anyone else.
function sharing(recipe: ShareRecipe, state: CookState, scale: () => number) {
  const share = $<HTMLButtonElement>("[data-share]")!;
  const shareStatus = $<HTMLElement>("[data-share-status]")!;
  // Phones and tablets have a share sheet worth opening; elsewhere, copy.
  const sheet = "share" in navigator && matchMedia("(pointer: coarse)").matches;
  if (!sheet) {
    $("span", share)!.textContent = "Kopier oppskriften";
    $(".icon", share)!.outerHTML = icon("copy");
  }
  share.addEventListener("click", async () => {
    const text = recipeText(recipe, scale());
    if (sheet) {
      try {
        shareStatus.textContent = "";
        await navigator.share({ title: recipe.title, text });
        return;
      } catch (e) {
        // Closing the share sheet is not an error.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    await copy(text, shareStatus, "Kopiert som tekst.");
  });

  const shoppingStatus = $<HTMLElement>("[data-shopping-status]")!;
  $("[data-copy-shopping]")?.addEventListener("click", () => {
    void copyShoppingList([{ recipe, factor: scale(), skip: state.checked }], shoppingStatus);
  });
}

// ---------- Timers ----------

let audio: AudioContext | undefined;
function chime() {
  try {
    audio ??= new AudioContext();
    const now = audio.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + i * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.3, now + i * 0.45 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.45 + 0.35);
      osc.connect(gain).connect(audio.destination);
      osc.start(now + i * 0.45);
      osc.stop(now + i * 0.45 + 0.4);
    }
  } catch {
    // No audio available.
  }
  navigator.vibrate?.([250, 120, 250, 120, 250]);
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return h ? `${h}:${mm}:${String(s).padStart(2, "0")}` : `${mm}:${String(s).padStart(2, "0")}`;
}

function timers(state: CookState, save: () => void) {
  const box = $<HTMLElement>("[data-timers]");
  if (!box) return;
  const links = $$<HTMLButtonElement>(".timer-link");
  const undo = $<HTMLButtonElement>("[data-undo-timer]", box)!;
  let stopped: CookState["timers"][number] | undefined;
  let undoTimeout: ReturnType<typeof setTimeout>;
  const runningFor = (link: HTMLButtonElement, now: number) =>
    state.timers.find((t) => t.end > now && t.label === link.dataset.label && t.seconds === Number(link.dataset.seconds));
  const status = $<HTMLElement>("[data-timer-status]")!;
  const originalTitle = document.title;

  // Keep each button mounted while the clock changes, including while focused.
  const render = () => {
    const now = Date.now();
    undo.hidden = !stopped;
    box.hidden = state.timers.length === 0 && !stopped;
    for (const link of links) {
      link.classList.toggle("is-running", !!runningFor(link, now));
    }
    const ringing: string[] = [];
    for (const t of state.timers) {
      let btn = $<HTMLButtonElement>(`[data-timer="${t.id}"]`, box);
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "timer";
        btn.dataset.timer = String(t.id);
        btn.innerHTML = `<span class="timer-label"></span><span class="timer-clock"></span>${icon("x")}`;
        $(".timer-label", btn)!.textContent = t.label;
        box.insertBefore(btn, undo);
      }
      const left = t.end - now;
      const done = left <= 0;
      if (done) ringing.push(t.label);
      if (btn.classList.contains("is-done")) continue;
      const clock = done ? "Ferdig" : formatClock(left);
      $(".timer-clock", btn)!.textContent = clock;
      const action = done ? "ferdig, trykk for å fjerne" : `${clock} igjen, trykk for å stoppe`;
      btn.setAttribute("aria-label", `${t.label}, ${t.text}: ${action}`);
      if (done) {
        btn.classList.add("is-done");
        status.textContent = `${t.label}: Tiden er ute.`;
        if (-left < 5000) chime();
        box.scrollLeft = btn.offsetLeft - box.offsetLeft;
      }
    }
    document.title = ringing.length ? `Ferdig: ${ringing.join(", ")}` : originalTitle;
  };

  undo.addEventListener("click", () => {
    if (!stopped) return;
    clearTimeout(undoTimeout);
    const timer = stopped;
    stopped = undefined;
    state.timers.push(timer);
    status.textContent = `${timer.label}: Tidtaker gjenopprettet.`;
    save();
    render();
    $<HTMLButtonElement>(`[data-timer="${timer.id}"]`, box)?.focus({ preventScroll: true });
    box.scrollLeft = box.scrollWidth;
  });

  box.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-timer]");
    if (!btn) return;
    const timer = state.timers.find((t) => t.id === Number(btn.dataset.timer));
    if (!timer) return;
    const focused = btn === document.activeElement;
    const next = btn.nextElementSibling === undo ? btn.previousElementSibling : btn.nextElementSibling;
    if (timer.end > Date.now()) {
      stopped = timer;
      status.textContent = `${timer.label}: Tidtaker stoppet. Du kan angre.`;
      clearTimeout(undoTimeout);
      undoTimeout = setTimeout(() => {
        stopped = undefined;
        render();
      }, 10000);
    }
    btn.remove();
    state.timers = state.timers.filter((t) => t !== timer);
    save();
    render();
    if (stopped) box.scrollLeft = box.scrollWidth;
    if (focused) {
      if (stopped) undo.focus({ preventScroll: true });
      else if (next instanceof HTMLElement) next.focus();
    }
  });

  for (const link of links) {
    link.addEventListener("click", () => {
      const existing = runningFor(link, Date.now());
      if (existing) {
        const btn = $<HTMLButtonElement>(`[data-timer="${existing.id}"]`, box)!;
        box.scrollLeft = btn.offsetLeft - box.offsetLeft;
        status.textContent = `${existing.label}: Tidtaker går allerede. ${formatClock(existing.end - Date.now())} igjen.`;
        return;
      }
      if (stopped && stopped.label === link.dataset.label && stopped.seconds === Number(link.dataset.seconds)) {
        clearTimeout(undoTimeout);
        stopped = undefined;
      }
      const seconds = Number(link.dataset.seconds);
      state.timers.push({
        id: Date.now(),
        label: link.dataset.label ?? "Tidtaker",
        text: link.textContent?.trim() ?? "",
        seconds,
        end: Date.now() + seconds * 1000,
      });
      // Unlock audio on this tap, so the chime can play later.
      try {
        audio ??= new AudioContext();
        void audio.resume().catch(() => {});
      } catch {
        // The visible countdown also works without audio support.
      }
      save();
      render();
      box.scrollLeft = box.scrollWidth;
      status.textContent = `${link.dataset.label}: Tidtaker startet for ${link.textContent?.trim()}.`;
    });
  }

  render();
  setInterval(() => {
    if (state.timers.length) render();
  }, 1000);
}

// ---------- Keep the screen on ----------

function wakeLock() {
  const btn = $<HTMLButtonElement>("[data-wake]");
  if (!btn || !("wakeLock" in navigator)) return;
  btn.hidden = false;
  const pref = storage<boolean>("mat:wake", true);
  let sentinel: WakeLockSentinel | null = null;
  let wanted = pref.get();

  const render = () => {
    const on = Boolean(sentinel && !sentinel.released);
    btn.setAttribute("aria-pressed", String(on));
    btn.classList.toggle("is-on", on);
  };
  const status = $<HTMLElement>(".wake-status")!;
  const acquire = async (manual = false) => {
    status.textContent = "";
    try {
      sentinel = await navigator.wakeLock.request("screen");
      sentinel.addEventListener("release", render);
    } catch {
      if (manual) status.textContent = "Nettleseren tillot ikke å holde skjermen på.";
      sentinel = null;
    }
    render();
  };

  btn.addEventListener("click", async () => {
    if (sentinel && !sentinel.released) {
      wanted = false;
      await sentinel.release();
      sentinel = null;
    } else {
      wanted = true;
      await acquire(true);
    }
    pref.set(wanted);
    render();
  });

  // The browser drops the lock when the tab is hidden; take it back on return.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && wanted && (!sentinel || sentinel.released)) void acquire();
  });

  if (wanted) void acquire();
  render();
}

liveSearch();
weekShopping();
recipePage();
