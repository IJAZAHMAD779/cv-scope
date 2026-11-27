# RenderCV “Classic” — attribution and changes

The third template in this project re-creates RenderCV's **classic** theme,
which is RenderCV's default design.

| | |
|---|---|
| Theme | `classic` |
| Author | Sina Atalay and individual contributors |
| Upstream | <https://github.com/rendercv/rendercv> |
| Version read | commit `1d4b87bc427e4cf61c0ef49623c971b0e2224708` (2026-03-25); Typst package `@preview/rendercv` 0.3.0, which declares Typst compiler 0.14.0 |
| Files consulted | `src/rendercv/schema/models/design/classic_theme.py`, `src/rendercv/renderer/rendercv_typst/lib.typ`, `src/rendercv/renderer/rendercv_typst/examples/classic.typ`, `examples/John_Doe_ClassicTheme_CV.yaml`, `examples/John_Doe_ClassicTheme_CV.pdf` |
| Licence | **MIT** — see [`RENDERCV-LICENSE.txt`](RENDERCV-LICENSE.txt) |
| Licence checked | 2026-11-27, through the GitHub licence API and the repository's `LICENSE` file |
| Adapted file | `src/templates/classic.typ` |
| Fonts | Source Sans 3 (OFL 1.1) — [`SOURCESANS3.md`](SOURCESANS3.md) |
| Icons | Font Awesome Free 7.3.1 SVG artwork (CC BY 4.0, vector — no icon font) — [`FONT-AWESOME.md`](FONT-AWESOME.md) |

**Source used: the upstream repository, not Overleaf.** Unlike the second
template, no Overleaf listing was involved at any point: the brief named the
`rendercv/rendercv` repository at commit `1d4b87b` as the source, and every
setting below was read from that commit.

**There is no `classic.yaml`.** RenderCV ships a YAML file for each of its
*other* themes (`engineeringresumes.yaml`, `moderncv.yaml`, …), but `classic` is
the default design, defined by the pydantic defaults in
`src/rendercv/schema/models/design/classic_theme.py`. The matching example
(`examples/John_Doe_ClassicTheme_CV.yaml`) has its whole `design:` block
commented out, which confirms it really uses the defaults. The values below are
therefore the defaults, cross-checked against the hand-written
`rendercv_typst/examples/classic.typ`.

## Reference PDF, and whether it disagrees with the theme settings

The reference is RenderCV's own example,
`examples/John_Doe_ClassicTheme_CV.pdf` (2 pages, 612×792 pt), rendered at the
same commit.

The PDF **agrees** with the theme defaults on everything that shapes the design:
Source Sans 3 throughout, black body text with `rgb(0, 79, 144)` (`#004F90`)
accents, US Letter with 0.7in margins, a 30pt bold centred name, 10pt justified
body with 0.6em leading, 1.4em bold section titles with a 0.5pt partial rule,
conections with 0.9em icons, and the right-hand date column. No disagreement was
found, so nothing was put to the user as an ambiguity in the design.

What the PDF does *not* show, and the defaults *do* set, are the two pieces of
status text RenderCV adds by default: the `Last updated in Mar 2026` top note and
the `NAME – page/total` footer. The user chose to leave the top note out and to
print the footer only when the document spans more than one page — see
“Departures” below.

## What we used, and what we did not

**Used:** the theme's *measurements and look*, read from the files above —
0.7in margins; US Letter; 30pt bold `#004F90` name, centred; contact row 0.7cm
below the name, 10pt, icons at 0.9em with 0.05cm of space, connections 0.5cm
apart; section titles 1.4em bold in the accent colour, preceded by 0.5cm and
followed by a 0.3cm gap, with a 0.5pt rule from 0.1cm after the text to the right
margin; 10pt body, justified, 0.6em leading; entries with a 4.15cm right-hand
column, 0.2cm side space, 1.2em between entries; bullets `•` with a 0.15cm
indent, 0.5em from marker to text.

**Not used:** RenderCV's Python code, its YAML schema, and the `@preview/rendercv`
Typst package. Nothing is imported or vendored from them — this repository
contains no Typst package imports at all. The template is a standalone Typst
program written for this app's data model.

## Departures, and why

These are deliberate and were agreed before the template was written:

1. **No “Last updated in Mar 2026” top note.** It would print text the user never
   typed, and a date the user did not choose.
2. **A page footer, but only from the second page on.** The reference prints
   `NAME – 1/2` at the foot of every page. This build prints the same grey italic
   footer only when the document actually spans two or more pages, so a one-page
   resume ends with the last section rather than a stray `1/1`.
3. **No computed time spans.** RenderCV can compute “2 years 10 months” under an
   experience entry (`show_time_spans_in: [experience]`). This app stores dates
   as free text (`Jan 2023 – Present`), so no duration is derived from them.
4. **Education reads “Institution, Degree”.** RenderCV's classic education entry
   prints the degree first and bolds it together with the institution
   (`**PhD**, **Princeton University**, Computer Science`). This app's education
   model is institution-first and both existing templates print it that way, so
   the same data reads in the same order whichever template is selected; only the
   institution is bold.
5. **Contact text can wrap.** RenderCV's own connections code wraps too, but the
   example happens to fit on one row. The app adds a phone number, so the row is
   longer; when it wraps it stays centred — it is explicitly not justified.
6. **Icons are Font Awesome Free 7.3.1, drawn as vector artwork.** RenderCV uses
   the same icons through the Font Awesome *font*; this build inlines the
   matching SVGs and draws them as images, so no private-use glyph reaches the
   PDF's text layer. The files are listed in
   [`FONT-AWESOME.md`](FONT-AWESOME.md), and the artwork was measured to land
   within 0.1 pt of the glyphs it replaced.

The written record of what the user approved, and the measured comparison with
the reference PDF, are in [`../docs/templates.md`](../docs/templates.md).

## MIT attribution

RenderCV is Copyright (c) 2023 Sina Atalay, MIT licensed. The design of this
template derives from that theme. The licence text is reproduced in
[`RENDERCV-LICENSE.txt`](RENDERCV-LICENSE.txt), and the MIT notice is repeated in
[`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).
