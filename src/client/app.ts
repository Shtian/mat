// Browser enhancements. Every page reads without this script; it adds live
// search, cook-mode state, scaling, timers and keeping the screen on.

import { iconPaths } from "../icon-paths";
import { type ParsedIngredient, scaleIngredient } from "../quantity";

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
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const params = new URLSearchParams(new FormData(form) as unknown as Record<string, string>);
      if (!params.get("q")) params.delete("q");
      const qs = params.toString();
      history.replaceState(null, "", qs ? `/?${qs}` : "/");
      // Tag links carry the query along.
      for (const a of $$<HTMLAnchorElement>(".tags a")) {
        const u = new URL(a.href);
        const q = params.get("q");
        if (q) u.searchParams.set("q", q);
        else u.searchParams.delete("q");
        a.href = u.pathname + u.search;
      }
      controller?.abort();
      controller = new AbortController();
      params.set("partial", "1");
      try {
        const res = await fetch(`/?${params}`, { signal: controller.signal });
        if (res.ok) results.innerHTML = await res.text();
      } catch {
        // Aborted by a newer keystroke.
      }
    }, 140);
  });
}

// ---------- Recipe page ----------

type CookState = {
  checked: number[];
  current: number | null;
  servings: number | null;
  timers: Array<{ id: number; label: string; text: string; end: number; seconds: number }>;
  savedAt: number;
};

const STATE_TTL = 12 * 3600 * 1000;

function recipePage() {
  const main = $<HTMLElement>("main.recipe");
  if (!main) return;
  const id = main.dataset.recipeId;
  const store = storage<CookState | null>(`mat:recipe:${id}`, null);
  const saved = store.get();
  const fresh: CookState = { checked: [], current: null, servings: null, timers: [], savedAt: Date.now() };
  const state: CookState = saved && Date.now() - saved.savedAt < STATE_TTL ? { ...fresh, ...saved } : fresh;
  const save = () => {
    state.savedAt = Date.now();
    store.set(state);
    updateReset();
  };

  // Ingredients check-off
  const checks = $$<HTMLInputElement>(".ingredient-check");
  checks.forEach((box, i) => {
    box.checked = state.checked.includes(i);
    box.addEventListener("change", () => {
      state.checked = checks.flatMap((b, j) => (b.checked ? [j] : []));
      save();
    });
  });

  // Steps: tap to plant the flag; tap the flagged step to finish it.
  const steps = $$<HTMLLIElement>(".step");
  const renderSteps = () => {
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
  const selectStep = (n: number) => {
    if (state.current === n) state.current = n < steps.length ? n + 1 : steps.length + 1;
    else state.current = n;
    renderSteps();
    save();
  };
  for (const li of steps) {
    const n = Number(li.dataset.step);
    $(".step-mark", li)?.addEventListener("click", () => selectStep(n));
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
  const unitWord = output?.textContent?.replace(/^[\d.,\s]+/, "") ?? "porsjoner";
  const decimal = $<HTMLElement>(".qty")?.textContent?.includes(".") ? "." : ",";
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
  const renderServings = () => {
    let factor: number;
    if (base) {
      const s = state.servings ?? base;
      factor = s / base;
      if (output) output.textContent = `${s} ${unitWord}`;
    } else {
      factor = state.servings ?? 1;
      if (output) output.textContent = `Mengde ×${String(factor).replace(".", ",")}`;
    }
    for (const { el, p } of qtys) el.textContent = scaleIngredient(p, factor, decimal);
    main.classList.toggle("is-scaled", factor !== 1);
  };
  for (const btn of $$<HTMLButtonElement>("[data-step-servings]")) {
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
    if (reset) reset.hidden = !(state.checked.length || state.current !== null);
  }
  reset?.addEventListener("click", () => {
    state.checked = [];
    state.current = null;
    for (const b of checks) b.checked = false;
    renderSteps();
    save();
  });
  updateReset();

  $("[data-print]")?.addEventListener("click", () => window.print());

  timers(state, save);
  wakeLock();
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
  const rung = new Set<number>();
  const originalTitle = document.title;

  const render = () => {
    const now = Date.now();
    box.hidden = state.timers.length === 0;
    box.innerHTML = state.timers
      .map((t) => {
        const left = t.end - now;
        const done = left <= 0;
        return `<button type="button" class="timer${done ? " is-done" : ""}" data-timer="${t.id}" aria-label="${t.label}, ${t.text}: ${done ? "ferdig, trykk for å fjerne" : `${formatClock(left)} igjen, trykk for å stoppe`}">
          <span class="timer-label">${t.label}</span>
          <span class="timer-clock">${done ? "Ferdig" : formatClock(left).replace(/:/g, '<span class="sep">:</span>')}</span>
          ${icon("x", 16)}
        </button>`;
      })
      .join("");
    const ringing = state.timers.filter((t) => t.end <= now);
    for (const t of ringing) {
      if (!rung.has(t.id)) {
        rung.add(t.id);
        // Timers that ran out while the page was closed don't ring on reload.
        if (now - t.end < 5000) chime();
      }
    }
    document.title = ringing.length ? `Ferdig: ${ringing.map((t) => t.label).join(", ")}` : originalTitle;
  };

  box.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-timer]");
    if (!btn) return;
    state.timers = state.timers.filter((t) => String(t.id) !== btn.dataset.timer);
    save();
    render();
  });

  for (const link of $$<HTMLButtonElement>(".timer-link")) {
    link.addEventListener("click", () => {
      const seconds = Number(link.dataset.seconds);
      state.timers.push({
        id: Date.now(),
        label: link.dataset.label ?? "Tidtaker",
        text: link.textContent?.trim() ?? "",
        seconds,
        end: Date.now() + seconds * 1000,
      });
      // Unlock audio on this tap, so the chime can play later.
      audio ??= new AudioContext();
      void audio.resume();
      save();
      render();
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
  const acquire = async () => {
    try {
      sentinel = await navigator.wakeLock.request("screen");
      sentinel.addEventListener("release", render);
    } catch {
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
      await acquire();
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
recipePage();
