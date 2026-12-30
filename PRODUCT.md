# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Bun + Hono, server-rendered HTML with a small amount of browser JavaScript. Storage through `Bun.SQL`: SQLite locally (and as the first deploy), Postgres when `DATABASE_URL` points at one. Ships as one Docker image to GHCR, deployed by Coolify on the `v10-shtian` VM, reachable only over Tailscale at `mat.shtian.info`.

## Users

One person (the owner) and the people they cook with. They open a recipe on a phone or tablet propped on the kitchen counter, or on a laptop while planning a meal. Hands are often wet or floury, attention is split between the pan and the screen.

The second "user" is an AI agent acting on the owner's behalf: it imports recipes from a URL, a photo, or pasted text, edits existing ones, and searches the collection.

## Product Purpose

A personal recipe collection without the blog preamble, ads, and pop-ups of recipe sites. Recipes come from the web or are written in agent sessions; an agent does all adding and editing through an API. Success: finding a recipe in seconds and cooking from it without the screen sleeping, without losing your place, and without doing arithmetic to scale it.

## Positioning

The collection is agent-maintained. There is no editor UI to learn: the owner tells an agent "save this", "change the oven temperature", or "find the lentil soup", and the agent does it through a documented API and an installed skill. The site itself only has to be excellent at reading and cooking.

## Operating Context

- Kitchen counter, phone or tablet, often at arm's length, at varied light.
- The screen must stay on while cooking (Wake Lock API; requires the HTTPS that mat.shtian.info has).
- Agent sessions on the owner's Mac (Claude Code, Codex, T3 Code) call the API over Tailscale.

## Capabilities and Constraints

- UI language is Norwegian (bokmål). Recipe content stays in whatever language it was written in.
- Reading features: search, tags, servings scaling, ingredient check-off, step tracking, keep-screen-on, step timers, print, share as plain text, copy a shopping list for a recipe or the week.
- No browser editing in v1. Agents only.
- No login: access control is the tailnet. The write API accepts an optional bearer token.
- Single-user scale: hundreds of recipes, not millions.

## Brand Commitments

- Name: "Mat" (Norwegian for food), at mat.shtian.info.
- The owner explicitly rejects AI-slop patterns: header eyebrows/kickers, coloured sidebar or border-left accents, heavily repeated terms, pulsing outlines or glows. Clean and quiet.

## Evidence on Hand

No recipe content yet. Seed or demo recipes must be clearly labelled as examples and replaced by real imports.

## Product Principles

1. The recipe is the interface. Ingredients and steps get the space; chrome stays out of the way.
2. Usable at arm's length with messy hands: big targets, readable type, state that survives a glance away.
3. Agent-first maintenance: every recipe fact is editable through the API, and the format is simple enough for an agent to produce correctly on the first try.
4. Fast and plain: server-rendered, works without JavaScript for reading, enhances when it is there.

## Accessibility & Inclusion

WCAG AA contrast in both light and dark themes, large touch targets (44px minimum) for cook-mode controls, respects reduced motion.
