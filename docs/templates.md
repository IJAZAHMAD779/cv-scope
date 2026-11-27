# PDF templates

The app has two PDF templates. Both are Typst programs that receive the resume
as JSON; neither knows anything about the editor, and neither can see user text
as Typst source.

| id | Label | Font | Licence |
|---|---|---|---|
| `faangpath` | FAANGPath Simple | New Computer Modern | CC BY 4.0 (template), GFL/GPL+exceptions (font) |
| `engineeringresumes` | RenderCV Engineering Resumes | XCharter | MIT (template), Bitstream Charter free licence (font) |

`faangpath` is the default. A draft or backup saved before templates existed has
no `template` key and opens in `faangpath`, which is exactly the layout it was
saved with.

## How a template is chosen and stored

The choice is part of the resume data (`template` in `src/model/resume.ts`), so
it is written to the draft in `localStorage` and to JSON backups by the same
code that stores everything else. Nothing else about the data changes: switching
a template does not touch a single field, does not offer an undo step, and does
not mark the sample content as edited. A backup from a future version that names
a template this build does not have falls back to `faangpath` instead of failing
to load.

## How fonts are loaded

Each template declares its fonts in `src/templates/registry.ts` (`fonts`). The
files live in `public/fonts/` and are served from this app's own origin.

- Fonts are fetched **only when the template is selected**: opening the app in
  FAANGPath never requests XCharter, and vice versa. `tests/e2e/resume.spec.ts`
  asserts this by watching the network.
- A Typst engine keeps its fonts for its lifetime, so a template change builds a
  new engine for the new font set and drops the previous one. One compiler is in
  memory at a time (the wasm itself comes from the browser cache).
- Nothing is fetched from a CDN, a font service or a Typst package registry. A
  Typst `#import "@preview/..."` would be a network dependency at render time,
  which is why this project vendors no Typst packages at all.

## Rendering safety

All rendering happens in the browser tab. The template only ever sees the JSON
that `serializeResume()` produced, which has already passed the Zod schema —
including the rule that links must be `http`, `https` or `mailto`. A value such
as `#eval("...")` is printed as literal text, never executed; the test suite
checks both templates with hostile input.

Previews are generation-counted in `src/preview/usePreview.ts`: a compile that
finishes after a newer one is discarded, so typing quickly or switching template
mid-render can never put an older render on screen. On a template switch the
previous template's pages are cleared immediately rather than left visible while
the new one compiles.

## What the DOCX keeps

The DOCX export is unchanged by this feature: it has one layout, built by
`src/docx/`, and the template picker says so in the UI. DOCX is not a
pixel-perfect copy of either PDF template and is not presented as one.

## Adding a third template

1. Add the id to `TEMPLATE_IDS` in `src/model/resume.ts` (append it; the first
   entry must stay `faangpath` so old data keeps its layout).
2. Write `src/templates/<id>.typ` reading `sys.inputs.at("resume")`.
3. Add an entry to `templates` in `src/templates/registry.ts` with `label`,
   `description`, `credit` and `fonts`.
4. Put the font files in `public/fonts/<family>/`, and record their provenance,
   version, hashes and licence in `licenses/` and `THIRD_PARTY_NOTICES.md`.
5. Nothing else: the picker, storage, backups and preview pick it up from the
   registry. `src/templates/registry.test.ts` fails if a declared font file is
   missing.

## Comparison with the reference PDF

`docs/templates-comparison.png` puts the upstream example
(`rendercv`'s `examples/John_Doe_EngineeringresumesTheme_CV.pdf`, the rendering
the Overleaf listing shows) next to this app's output for the sample resume.

Both were rasterised at 1.6× and measured with their embedded text positions, so
the numbers below are points, not impressions:

| Element | Reference | This app |
|---|---|---|
| Page size / margins | 612×792 pt, 0.7in | identical |
| Name | 25 pt, regular weight, centred at y=725 | identical (y=725) |
| Contact line | 10 pt, `\|` separated, 0.5cm spacing, y=698 | identical (y=698) |
| Section title | 12 pt (1.2 em), bold | identical |
| Rule under title | 0.5 pt, full width, 6 px above / 16 px below at 1.6× | identical (6 / 16–17) |
| Body | 10 pt, justified | identical |
| Date column | right-aligned, right edge at x=562 | identical (x=562) |
| Bullet | `•` at 13 pt, x=50, baseline −0.6 pt | identical (x=50) |
| Entry → first bullet | 16.4 pt | 16.3 pt |
| Entry → next entry | 26 pt | 25–26 pt |
| Heading → body | 20–22 pt | 20–22 pt |

### Differences, and why they are there

1. **No “Last updated in Mar 2026” top note, no page footer, no page numbers.**
   All three are optional in RenderCV and would print text the user never typed.
   The app's rule is that output contains only the user's content.
2. **Contact line can wrap.** The reference line fits on one row; a longer
   combination (location + phone + email + two links) wraps to a second centred
   row, as RenderCV's own connections code does when it runs out of width.
3. **No phone number in the reference** — this app has a phone field, so it
   prints `location | phone | email | links`.
4. **Publications, patents and other numbered lists.** The reference shows
   numbered lists and italic author lists, which come from RenderCV's nine entry
   types and its Markdown support. This app's data model has five standard
   sections and bullet-list custom sections, so custom content is printed as
   bullets. No text is lost — everything the user typed is rendered.
5. **Projects without dates.** The reference example dates its projects; this
   app's project model has no dates, so none are printed rather than inventing
   them.
6. **Italic and small caps are never used.** The data model has no emphasis
   field. XCharter Italic is still bundled because the reference PDF embeds it
   and a future editor could use it.
7. **Hyphenation of long words differs slightly** in justified paragraphs: both
   are Typst, but wrapping depends on the exact text.
