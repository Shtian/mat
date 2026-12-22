---
version: 1
slug: "src-views"
primary_target: "src/views"
related_targets: []
---

# Surface: recipe reader (index + recipe page)

Scope: `/` (collection index and search) and `/oppskrift/:slug` (recipe page). Mode: Read, with Operate moments (cook mode).
Audience/job: the owner at the kitchen counter, phone or tablet at arm's length, following a recipe; or on a laptop finding one.
Constraints: Norwegian UI, no eyebrows/kickers, no coloured side bars or border-left accents, no pulsing outlines, no repeated filler terms.

## Direction contract

THESIS: A field guide for the household's own food. Each recipe is a numbered entry identified at a glance; refuses the photo-card grid with a hero image on top.

OWN-WORLD: Cool paper white (dark: spruce night), spruce-green ink for structure, chanterelle yellow only for "you are here". Schibsted Grotesk throughout, tabular figures. Hairline rules only where the guide would rule a key; no cards, no shadows.

STORY: The reader finds the entry by name or tag, sees time and yield in one line, scales servings, checks ingredients off, and follows steps with a flag that survives a glance away and a reload.

FIRST VIEWPORT: Recipe page: entry number small, title large and winning, one meta line, then a controls row (servings stepper, keep-screen-on). Ingredients column, each line running from amount to name on one left edge, beside the steps on wide screens; stacked on phones.

FORM: field guide, candidate 4 of 7, seed e8639a34.
Raises: from fly-posted hoarding, one calm panel and one word big enough to win (the title). From Crouwel grid, ingredient lines snap to one left edge. From cutting-bench rail, state is a mark not a hue: struck when done, flagged where you stopped. From tensegrity column, distinct states for upcoming, current, done.
Signature interaction: tapping a step plants the chanterelle flag; earlier steps strike through; the flag and checks persist per recipe.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
