---
name: mat
description: Save, edit and find recipes in the owner's recipe collection "Mat" (mat.shtian.info). Use when the owner asks to save a recipe from a URL, photo or pasted text, change an existing recipe, or find one they have saved ("lagre oppskrift", "legg til i Mat", "finn oppskriften på ...").
---

# Mat

Mat is the owner's recipe site. The site is read-only; you maintain it through its JSON API.

- Base URL: `${MAT_URL:-https://mat.shtian.info}`. It is only reachable over the owner's Tailscale network.
- Writes need `Authorization: Bearer $MAT_API_TOKEN`. If the variable is unset, load it from `~/.config/mat/env`. Never print the token.
- Read `GET /api` once per session. It is the authoritative description of the recipe format and endpoints; follow it over anything you remember.

## Workflows

**From a URL**
1. `POST /api/import` with `{"url": "...", "save": false}`.
2. Review the draft against the page: one ingredient per line with the amount first, one action per step, sensible tags (check `GET /api/tags` and reuse existing ones). Keep the recipe's language. Keep `source.url`.
3. `POST /api/recipes` with the cleaned draft.
4. If import returns 422, read the page yourself, write the recipe in the documented format, and POST it with `source.url` set.

**From a photo or pasted text**
Transcribe it faithfully into the documented format and `POST /api/recipes`. Don't invent amounts, times or steps that aren't there; put uncertainties in `notes`. A photo of the finished dish can be attached with `PUT /api/recipes/{id}/image` (raw image bytes, `content-type: image/jpeg`).

**Edit**
`GET /api/recipes/{id or slug}`, change only what was asked, then `PUT` the whole recipe back (or `PATCH` single fields). Arrays are replaced, never merged.

**Find**
`GET /api/recipes?q=...` (words are AND-ed, Norwegian letters are folded, so `rodbet` finds `rødbet`). Answer with the title and `url` of the best match; mention close alternatives.

Always end by giving the owner the recipe's `url`. Delete only when asked explicitly.

## Example

```bash
MAT="${MAT_URL:-https://mat.shtian.info}"
[ -z "$MAT_API_TOKEN" ] && [ -f ~/.config/mat/env ] && . ~/.config/mat/env
AUTH=(); [ -n "$MAT_API_TOKEN" ] && AUTH=(-H "Authorization: Bearer $MAT_API_TOKEN")
curl -fsS "${AUTH[@]}" -H 'content-type: application/json' \
  -d '{"url":"https://example.com/linsesuppe","save":false}' "$MAT/api/import"
```
