---
name: Mat
description: The household's own recipe collection, read like a field guide at the kitchen counter.
colors:
  spruce: "oklch(0.43 0.075 160)"
  spruce-hover: "oklch(0.36 0.07 160)"
  on-spruce: "oklch(0.98 0.006 155)"
  chanterelle: "oklch(0.82 0.15 80)"
  chanterelle-wash: "oklch(0.95 0.055 88)"
  on-chanterelle: "oklch(0.3 0.06 65)"
  paper: "oklch(0.975 0.006 155)"
  paper-sunk: "oklch(0.948 0.01 155)"
  ink: "oklch(0.24 0.028 165)"
  ink-2: "oklch(0.44 0.026 165)"
  ink-3: "oklch(0.54 0.018 165)"
  rule: "oklch(0.88 0.012 160)"
  rule-strong: "oklch(0.63 0.02 160)"
  spruce-night: "oklch(0.78 0.085 160)"
  spruce-hover-night: "oklch(0.85 0.08 160)"
  on-spruce-night: "oklch(0.18 0.02 165)"
  chanterelle-night: "oklch(0.82 0.14 80)"
  chanterelle-wash-night: "oklch(0.34 0.08 85)"
  on-chanterelle-night: "oklch(0.24 0.05 65)"
  paper-night: "oklch(0.19 0.018 165)"
  paper-sunk-night: "oklch(0.225 0.02 165)"
  ink-night: "oklch(0.94 0.008 155)"
  ink-2-night: "oklch(0.78 0.016 160)"
  ink-3-night: "oklch(0.62 0.016 160)"
  rule-night: "oklch(0.31 0.018 165)"
  rule-strong-night: "oklch(0.51 0.02 165)"
typography:
  display:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.375rem, 1.5rem + 3.6vw, 4.5rem)"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.035em"
  index-letter:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1
  wordmark:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  search:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 1rem + 1vw, 1.625rem)"
    fontWeight: 500
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 720
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  lede:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.5
  step:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"ss01\""
  fact:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 620
    fontFeature: "\"tnum\""
  label:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
  detail:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  caption:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  focus: "4px"
  tick: "5px"
  thumb: "6px"
  md: "8px"
  circle: "50%"
  pill: "999px"
spacing:
  gutter: "16px"
  gutter-wide: "32px"
  target: "2.75rem"
  measure: "65ch"
  container: "76rem"
  xs: "0.25rem"
  sm: "0.5rem"
  md: "1rem"
  lg: "1.75rem"
  xl: "3rem"
components:
  wordmark:
    textColor: "{colors.spruce}"
    typography: "{typography.wordmark}"
    padding: "0.5rem 0"
  wordmark-hover:
    textColor: "{colors.spruce-hover}"
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.search}"
    height: "3.75rem"
  tag-link:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    padding: "0.5rem 0"
  tag-link-current:
    textColor: "{colors.ink}"
  entry-row:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "0.875rem 0"
    height: "5.5rem"
  entry-thumb:
    backgroundColor: "{colors.paper-sunk}"
    rounded: "{rounded.thumb}"
    size: "64px"
  ingredient-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "0.6rem 0"
    height: "2.875rem"
  tick:
    backgroundColor: "transparent"
    rounded: "{rounded.tick}"
    size: "1.375rem"
  tick-checked:
    backgroundColor: "{colors.spruce}"
    textColor: "{colors.on-spruce}"
  step-mark:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "{spacing.target}"
  step-mark-done:
    textColor: "{colors.spruce}"
  step-mark-current:
    backgroundColor: "{colors.chanterelle}"
    textColor: "{colors.on-chanterelle}"
  step-current:
    backgroundColor: "{colors.chanterelle-wash}"
    rounded: "{rounded.md}"
    padding: "1.125rem 0.75rem"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "{spacing.target}"
  icon-button-active:
    backgroundColor: "{colors.paper-sunk}"
  quiet-button:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    height: "{spacing.target}"
    padding: "0 0.25rem"
  quiet-button-hover:
    textColor: "{colors.ink}"
  timer-link:
    textColor: "{colors.spruce}"
    rounded: "{rounded.focus}"
  timer-chip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    height: "{spacing.target}"
    padding: "0 0.75rem 0 1rem"
  timer-chip-done:
    backgroundColor: "{colors.chanterelle}"
    textColor: "{colors.on-chanterelle}"
  wake-switch:
    backgroundColor: "{colors.rule}"
    rounded: "{rounded.pill}"
    width: "2.5rem"
    height: "1.5rem"
  wake-switch-on:
    backgroundColor: "{colors.spruce}"
  cookbar:
    backgroundColor: "{colors.paper}"
    padding: "0.625rem 16px"
---

# Design System: Mat

## Overview

**Creative North Star: "The Household Field Guide"**

Mat reads like a field guide to the household's own food. Every recipe is a numbered entry in a ruled key, found by name or tag and identified at a glance. Nothing sits in a card and nothing floats. The page is cool paper white, or spruce night in the dark scheme. Spruce-green ink carries the structure. Chanterelle yellow appears only where the cook is right now.

Density is calm, with type sized for a phone propped at arm's length. One grotesk face does all the work, and weight carries the hierarchy, from a heavy recipe title that wins the page down to quiet grey labels. Times and entry numbers are set in tabular figures so they line up. Hairline rules divide rows the way a printed key would. A heavier ink rule opens each section.

State is shown as a mark on the page: a filled tick, struck-through text, a check in a circle, a planted flag. Motion is brief and functional (150 to 250ms colour and position transitions on one ease-out curve). It turns off completely under reduced motion. The system has no decorative animation, glow or pulse.

**Key Characteristics:**
- One typeface (Schibsted Grotesk, variable 400 to 900) with tabular figures for numbers that stack or change in place.
- Flat paper with ruled rows. No cards, no shadows, no tinted panels except the current step.
- Spruce for structure and confirmed state, chanterelle only for "you are here".
- One text edge: ingredient amounts run into the name, entry numbers sit in a fixed 3ch column.
- Large touch targets (44px) on every cooking control. Cooking controls sit in a sticky bottom bar.
- Full light and dark parity through the same token names.

## Colors

A cool, green-tinted neutral paper, ink tinted towards spruce, and one warm mushroom-yellow signal used sparingly.

### Primary
- **Spruce Ink** (`spruce`): the structural accent. Used for the wordmark, the index letters, the focus ring, checked ingredient ticks, the "done" step check, scaled quantities, timer links and the on state of the keep-screen-on switch. In the dark scheme it lifts to a pale spruce (`spruce-night`) so it stays legible on the night paper.
- **Deep Spruce** (`spruce-hover`): hover state for spruce-coloured links such as the wordmark.
- **Paper on Spruce** (`on-spruce`): the check glyph inside a filled spruce tick.

### Secondary
- **Chanterelle** (`chanterelle`): the "you are here" mark. Used for the current step's flag disc, a finished timer chip, the underline under the selected tag, and the hover underline on an entry title.
- **Chanterelle Wash** (`chanterelle-wash`): the soft field behind the current step and the text-selection highlight. In the dark scheme it becomes a deep ochre (`chanterelle-wash-night`) rather than a bright tint.
- **Chanterelle Shadow** (`on-chanterelle`): dark brown text and glyphs on chanterelle.

### Neutral
- **Cool Paper** (`paper`): page background. It is also the cook bar's background, so the bar reads as part of the page.
- **Sunk Paper** (`paper-sunk`): image placeholders and the pressed state of round icon buttons.
- **Spruce Black** (`ink`): primary text, the 2px rule above section headings, the search underline at rest, and the running timer chip.
- **Field Grey** (`ink-2`): secondary text such as ledes, meta, units, tag links and quiet buttons.
- **Lichen Grey** (`ink-3`): tertiary text such as entry numbers, tag counts, and completed ingredients and steps.
- **Hairline** (`rule`): 1px row dividers and the switch track at rest.
- **Strong Hairline** (`rule-strong`): outlines of ticks, step marks and icon buttons, link underlines at rest, and the scrollbar thumb.

### Named Rules
**The Chanterelle Rule.** Yellow means "you are here" and nothing else: the current step, the selected tag, the timer that just finished, the row under the pointer. Never use it for decoration, branding or emphasis.

**The Mark Not Hue Rule.** A state change adds a mark. Done ingredients get a filled tick and a strike. Done steps get a check and drop to Lichen Grey. The current step gets a flag. Do not signal state by colour alone.

## Typography

**Display Font:** Schibsted Grotesk (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Schibsted Grotesk (same stack)

**Character:** A sturdy Scandinavian news grotesk used at many weights from its variable axis (400, 500, 560, 620, 650, 720, 760, 800). Heavy and tightly tracked at the top, open and plain at reading sizes. Body text turns on stylistic set 1. Figures are tabular except in running text.

### Hierarchy
- **Display** (760, fluid 2.375 to 4.5rem, line-height 1, tracking -0.035em, max 18ch, balanced): the recipe title only. It is the one word on the page big enough to win.
- **Index Letter** (800, 1.5rem on phones, 2.25rem from 800px, spruce): the alphabetical letters that head each group in the collection index.
- **Wordmark** (800, 1.625rem, tracking -0.03em, spruce): "Mat" in the masthead. It is the only branding.
- **Search** (500, fluid 1.25 to 1.625rem): the text typed into the collection finder, sized as a headline so the search reads as the index's main action.
- **Headline** (720, 1.375rem, tracking -0.02em): section headings (Ingredienser, Fremgangsmåte, Notater), always sitting under a 2px ink rule.
- **Title** (650, 1.1875rem, line-height 1.25): entry titles in the index. Sub-group headings use 650 at 1rem in Field Grey.
- **Lede** (400, 1.1875rem, line-height 1.5, max 52ch): the recipe description.
- **Step** (400, 1.125rem, line-height 1.6, max 65ch): method steps. It is set larger than body because it is read from arm's length mid-task.
- **Body** (400, 1.0625rem, line-height 1.55): ingredients, notes, default text.
- **Fact** (620, 1.0625rem, tabular): the values in the meta line (number, time, yield, source).
- **Label** (500, 0.9375rem): tag links, quiet buttons, the hit count, timer chips, footer text.
- **Detail** (0.875rem) for index numbers, compact times and preparation details.
- **Caption** (400, 0.8125rem): fact labels (Nr., Tid, Gir, Kilde) and tag counts.

### Named Rules
**The One Face Rule.** Schibsted Grotesk is the only typeface. Hierarchy comes from weight, size and tracking, never from a second family.

**The Tabular Rule.** Every number that stacks or changes in place (entry number, time, count, timer clock) is set in tabular figures so columns of numbers align. Ingredient amounts are running text and use proportional figures.

**The Title Wins Rule.** On a recipe page only the title is display-sized. Nothing small sits above it. The entry number is a fact in the meta line, not a label over the heading.

## Layout

All content sits in one centred container (76rem max) with a side gutter of 16px on phones and 32px from 700px.

**Collection index.** The search field (max 44rem) has an underline instead of a box. Below it is a wrapping row of tag links. Longer lists show the five most used tags and “Flere merker”. The active filter always stays visible. Results are ruled rows grouped by first letter, with the letter in a 4rem left column from 800px and stacked above the group on phones. Each row is a grid: entry number (3ch), title with an optional two-line description, total time on the right, and an optional 64px square thumbnail. When a group has no images, the thumbnail column disappears. Below 560px the number is hidden, the time drops under the title, and the thumbnail shrinks to 56px.

**Recipe page.** The head stacks the title, lede, meta line, time breakdown and dot-separated tags. If there is a photo, from 900px it sits beside the title block (1.25fr to 1fr, bottom-aligned) at 4:3, never as a hero above the title. The body is two columns from 900px: ingredients (18 to 23rem, sticky at 1.5rem from the top) and method (fluid), with a 4.5rem gap. On phones they stack. Notes follow at a max of 48rem, then «Historikk», the cooking log: dated entries newest first, the date in ink-2 above each entry, hairlines between entries. A ruled footer holds the dates and print button.

**Cook bar.** A sticky bar at the bottom of the viewport, full-bleed, respecting the safe-area inset. It holds the servings stepper on the left and the keep-screen-on switch on the right. Running timers take one horizontally scrollable line above them on narrow screens and sit between them on wide screens. On phones, three or more timers stack the label above each countdown to save width.

**Rhythm.** Spacing runs on rem steps (0.25, 0.5, 0.75, 1, 1.25, 1.75, 2.5, 3, 4.5rem). Rows sit on about 0.6 to 1.1rem of vertical padding with hairlines between them. Reading measure is 65ch for steps and notes.

**Breakpoints.** 368px (stacked switch label), 480px (shorter stepper and switch label), 560px (compact index rows), 700px (wider gutter), 800px (index letter column), 900px (two-column recipe, photo beside title, timers inline). The last breakpoint uses 52.25rem of available recipe width so enlarged text can keep the stacked layout.

**Print.** The masthead, cook bar, tags and controls are hidden. Colours go to pure black on white, the two-column layout tightens, and ticks, timer icons and the current-step wash are removed.

### Named Rules
**The One Edge Rule.** An ingredient reads as one line of text: amount in semibold, unit in Field Grey, then the name. Every line starts on the same left edge beside the tick, with or without an amount, and wraps back to that edge. Amount and unit never break apart. Do not split them into columns: scaled ranges and lines without an amount leave gaps and squeeze the name.

**The Arm's Length Rule.** Every cooking control (step marks, stepper buttons, the switch row, quiet buttons, timer chips) is at least 44px (`target`) in its tappable dimension. Ingredient rows are at least 46px tall and the whole row is tappable.

## Elevation & Depth

Mat is flat. Depth comes from rules and position, not shadow: hairlines between rows, a 2px ink rule over each section, and sticky placement for the ingredients column and the cook bar. The cook bar is separated by a single hairline and the same paper colour, not a shadow. The only tonal fill on the page is the chanterelle wash behind the current step.

### Named Rules
**The Ruled Key Rule.** Separate things the way a printed key would: a 1px hairline between rows, a 2px ink rule above a section heading. Never use a card, a box or a drop shadow to group content.

## Shapes

The page itself is square: rows, sections and the search field are open and edged only by horizontal rules. Rounding is kept for things you touch or that hold an image. The 8px radius (`md`) is used on the recipe photo and on the current-step field. Thumbnails use 6px. Ingredient ticks are 5px rounded squares. Step marks and icon buttons are full circles with a 1.5px Strong Hairline outline. Timer chips and the switch are pills. The focus ring is a 2px spruce outline at 3px offset with a 4px radius. Icons are line icons from the Lucide set at a single 1.75 stroke weight, sized 14 to 22px, inheriting the text colour.

## Components

### Buttons
Quiet and outlined. No filled primary buttons exist.
- **Round icon button:** a 44px circle with a 1.5px Strong Hairline outline and a minus or plus line icon. On hover the outline turns spruce. On press it fills with Sunk Paper.
- **Quiet button:** text plus a 16px icon in Field Grey at label size, 44px tall, with no border or fill. It turns ink on hover. Used for “Nullstill fremdrift” after the steps and “Skriv ut”. Reset clears the checks and flag. “Angre nullstilling” restores them until the next progress change. “Del oppskriften” sits beside the week-plan toggle; without a touch share sheet it reads “Kopier oppskriften”. “Kopier handleliste” closes the ingredient list and leaves out ticked rows; the same button closes “Denne uka” on the index. They confirm in a short Field Grey status line next to the button.
- **Focus:** every control uses the global spruce focus ring.

### Chips
- **Timer chip:** a pill in reversed colours (ink background, paper text), 44px tall. It shows the step label at 80% opacity, the countdown in bold tabular figures, and a close icon. Tapping it stops the timer. “Angre stopp” restores the original deadline for ten seconds after a stop. A reminder asks the cook to keep the recipe open for alerts. When it finishes it turns chanterelle with dark brown text, plays a short chime, vibrates, and the page title changes to "Ferdig: …".
- **Tag link:** plain Field Grey text at label size with a small Lichen Grey count. The selected tag turns ink at 600 weight with a 2px chanterelle underline.

### Inputs / Fields
- **Search field:** no box. A 2px ink underline, a 22px search icon in Field Grey, and headline-sized input text with a Lichen Grey placeholder. On focus the underline turns spruce over 200ms. Results update live as you type. A polite status message announces the result count or explains how to retry.
- **Ingredient tick:** a 22px rounded square with a Strong Hairline outline. On hover the outline turns spruce. When checked it fills spruce with a paper check, the quantity, unit and name drop to Lichen Grey, and the name is struck through with a 1.5px line. The whole row is the label. Checks persist per recipe.
- **Keep-screen-on switch:** a 40 by 24px pill track (Hairline fill, Strong Hairline outline) with a paper thumb, next to the label "Hold skjermen på" (shortened to "Skjerm på" up to 480px). When on, the track fills spruce, the thumb slides 1rem over 250ms, and the label turns ink. It only appears when the browser supports Wake Lock.
- **Servings stepper:** two round icon buttons around a centred tabular value ("4 porsjoner" or "Mengde ×1"). When the amount is scaled, every quantity turns spruce.

### Navigation
- **Masthead:** the spruce wordmark on the left, which is also the link back to the index. On the index a Field Grey recipe count sits on the right. Recipes add a back arrow to the wordmark and a shortcut to the method on the right. With a step flagged, the shortcut resumes at that step. In the single-column layout, the ingredient and method headings also link to each other. The ingredient shortcut returns to the flag when set.

### Index Entry Row
A ruled grid row: Lichen Grey tabular number, a 650-weight title with a two-line-clamped Field Grey description, total time on the right, and an optional rounded thumbnail. On hover the title gets a 2px chanterelle underline. The whole row is one link.

### Step Marker (signature)
Each method step is a row with a 44px circular mark beside the step text. Step numbers remain visible in all three states.
- **Upcoming:** an outlined circle with the step number in bold tabular figures, text in ink.
- **Current:** tap a mark or the step text to plant the flag. The row gets the chanterelle wash with an 8px radius, and the mark becomes a solid chanterelle disc with a flag icon.
- **Done:** every step before the current one shows a spruce check in a spruce-outlined circle, with text in Lichen Grey.

Tapping the flagged step advances the flag and brings the new step into view. Keyboard focus follows when advancing with the keyboard. Inline durations in the step text ("20 minutter") are spruce timer links with a dotted underline and a clock icon. Tapping one starts a timer chip in the cook bar. Running durations have a solid underline. Tapping the same duration again reveals the running timer. The flag, ingredient checks and running timers persist per recipe across reloads.

## Do's and Don'ts

### Do:
- **Do** use the token names (`paper`, `ink`, `ink-2`, `ink-3`, `rule`, `rule-strong`, `spruce`, `chanterelle`, `chanterelle-wash`) so the light and night schemes switch together.
- **Do** keep chanterelle to "you are here" states only (current step, selected tag, finished timer, hovered entry).
- **Do** show state with a mark (tick, strike, check, flag) and back it with the right ARIA state (`aria-pressed`, `aria-current`).
- **Do** set stacked and changing numbers in tabular figures, and run ingredient amounts into the name on one left edge.
- **Do** make every cooking control at least 44px (`target`) and keep cook-mode controls in the sticky bottom bar.
- **Do** separate rows with 1px hairlines and open sections with a 2px ink rule over the heading.
- **Do** keep transitions on the one ease-out curve at 150 to 250ms, and let reduced motion turn them off.
- **Do** keep a recipe photo beside or after the title, never above it.

### Don't:
- **Don't** put an eyebrow, kicker or small label above a heading. The entry number belongs in the meta line, not over the title.
- **Don't** use coloured side bars or border-left accents to mark a row, a note or the current step. The current step uses a full wash and a flag, nothing on its edge.
- **Don't** use pulsing outlines, glows or looping animation, including on a running or finished timer.
- **Don't** repeat the same filler term or label across a screen. Say a thing once, in Norwegian.
- **Don't** put recipes in a photo-card grid or use cards, boxed panels or drop shadows to group content.
- **Don't** add a second typeface or use colour alone to show that something is done.
