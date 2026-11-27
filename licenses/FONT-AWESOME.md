# Font Awesome Free 7 — provenance, licence and attribution

The **Classic** template draws seven small icons next to the contact details
(location, phone, email, website, LinkedIn, GitHub, X). They are Font Awesome's
own **vector artwork**, inlined into `src/templates/classic.typ` and drawn by
Typst as images — **not** as an icon font.

That matters for resumes: a font-based icon puts a private-use codepoint
(`U+F3C5`, `U+F095`, …) into the PDF's text layer, which text extractors and
applicant-tracking systems see as junk characters. Vector artwork adds no text
at all, so the text layer contains only what the user typed.

| | |
|---|---|
| Release | **Font Awesome Free 7.3.1** |
| Upstream | <https://github.com/FortAwesome/Font-Awesome>, tag `7.3.1` (commit `14c65a3747d0f3b751f15831fc719236aea8729d`) |
| Files used | `svgs/solid/{location-dot,phone,link}.svg`, `svgs/regular/envelope.svg`, `svgs/brands/{linkedin,github,x-twitter}.svg` |
| Fetched | 2026-11-27, with the GitHub contents API (base64 blob download) |
| Licence | **Icons: CC BY 4.0.** The font files would be SIL OFL 1.1 and the project's code MIT, but **neither fonts nor code are used or shipped here** — only the SVG artwork |
| Copyright | Fonticons, Inc. |
| Changed | **No.** The files are byte-for-byte the upstream SVGs. The template stores each file verbatim as a string literal and substitutes the theme colour for `currentColor` at render time, so the bundled files themselves are untouched |
| Shipped in | `src/templates/icons/fontawesome7/*.svg` (inputs, audit copies) and inline in `src/templates/classic.typ` (what the renderer draws). Nothing is fetched at runtime |

Full licence text: [`fontawesome/LICENSE.txt`](fontawesome/LICENSE.txt).

## Required attribution

Font Awesome's icons are licensed CC BY 4.0, which requires attribution. This
project credits them in the app itself (the credit line under the template
picker, shown whenever Classic is selected), in
[`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md), in
[`../README.md`](../README.md) and here:

> Icons: **Font Awesome Free 7.3.1** by Fonticons, Inc. — <https://fontawesome.com>
> — licensed **CC BY 4.0**.

## Files shipped

| File | Bytes | SHA-256 | Used for |
|---|---|---|---|
| `location-dot.svg` | 495 | `98e645bd1dba198ee49e44acfe0c9d96f478309c0545c1f7765d2449bf74d9b8` | location |
| `phone.svg` | 626 | `7344547f9b0dd3b216c1cfca9b08c74d08a5b89ad0bf9b161fcbe0de9a3f8e85` | phone |
| `envelope.svg` | 776 | `9a50cb476a7c252152990103ea51a0b8b10abedf261e7216339dcefa4987a071` | email (the **Regular** style, as in RenderCV's reference PDF) |
| `link.svg` | 1,208 | `14086056b4c0256c709b2690454adc87dff71a7cb6c3e7341f23abc62b7ceada` | any other website |
| `linkedin.svg` | 728 | `5b0f1ff5219cf0f065b03c6aa0e26d26d4333b59e3d8efff4201d84deb9be1c6` | LinkedIn |
| `github.svg` | 894 | `61092c02fa2e95631eeb472b7fccd5230b0a5da3574847e22fecd974fad496d9` | GitHub |
| `x-twitter.svg` | 485 | `45320f7c5649f3ff5ecfb987884970bbf08bbc1a2dc2062e62fd09bfdb73f8ec` | X / Twitter |

Each file carries Font Awesome's own notice comment inside it, which is how the
attribution also travels with the artwork.

## Geometry

Every Font Awesome SVG has a `viewBox` 512 units high — the font's em box: 448
units above the baseline and 64 below (`hhea` ascent 448, descent −64, 512 units
per em). The template sizes each icon's layout box to `0.875em` above the
baseline and `0.125em` below, which is exactly what the glyphs it replaced
contributed, so line heights and page geometry are unchanged. The artwork's ink
was measured to sit within 0.1 pt of where the old glyphs sat.

## What this replaced

Font Awesome Free 7.3.1 **font files** (`FontAwesome7Free-Solid-900.otf`,
`FontAwesome7Free-Regular-400.otf`, `FontAwesome7Brands-Regular-400.otf`) were
bundled for this template in the previous revision and are now removed from
`public/fonts/`, because nothing uses them any more: the icons are drawn from
the SVGs above. Their OFL 1.1 licence never required attribution, so dropping
them changes nothing about the notices — the CC BY 4.0 attribution for the icons
stays, and it is the only obligation that ever applied to what ships now.
