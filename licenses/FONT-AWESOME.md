# Font Awesome Free 7 — provenance, licence and attribution

The **Classic** template draws six small icons in front of the contact details
(location, phone, email, website, LinkedIn, GitHub). Typst needs a font for those
glyphs, so the relevant Font Awesome Free OTF files ship with the app.

| | |
|---|---|
| Release | **Font Awesome Free 7.3.1** |
| Upstream | <https://github.com/FortAwesome/Font-Awesome>, tag `7.3.1` (commit `14c65a3747d0f3b751f15831fc719236aea8729d`), `otfs/` directory |
| Fetched | 2026-11-27, with the GitHub contents API (base64 blob download) |
| Licences | **Fonts: SIL OFL 1.1.** **Icons: CC BY 4.0.** (The project's *code*, MIT, is not used here.) Full texts in [`fontawesome/LICENSE.txt`](fontawesome/LICENSE.txt) |
| Copyright | Fonticons, Inc. |
| Embedding bits | `fsType` 0 (“installable embedding”) in all three files |
| Changed | **No.** Byte-for-byte copies of the upstream OTFs, renamed only to make the family obvious in the file listing |

## Required attribution

Font Awesome's icons are licensed CC BY 4.0, which requires attribution. This
project credits them in the app itself (the credit line under the template
picker, shown whenever Classic is selected), in
[`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md), in
[`../README.md`](../README.md) and here:

> Icons: **Font Awesome Free 7.3.1** by Fonticons, Inc. — <https://fontawesome.com>
> — licensed **CC BY 4.0**. Font files: **SIL OFL 1.1**.

## Files shipped

| File | Bytes | SHA-256 | Upstream blob |
|---|---|---|---|
| `public/fonts/fontawesome7/FontAwesome7Free-Solid-900.otf` | 414,704 | `6beb23abfcf4d938c01fc7a109c636f0a84f9032ea698990a57d2fd30b010a26` | `8ff427791ab78fb5116d11ceb0d4d57f63687091` |
| `public/fonts/fontawesome7/FontAwesome7Free-Regular-400.otf` | 87,340 | `6ea0b33b149ce7e38573067b5d55ceccd49b245b38c053bcfde563e7ed343246` | `94f346e65b8272723886309a6bb6ec7b85b418a0` |
| `public/fonts/fontawesome7/FontAwesome7Brands-Regular-400.otf` | 222,180 | `0d1253642b9a55347cf6f020cedf47ac770379b76dd332db91ebe99fea7a06c2` | `d3c8bfd4399d1836689c84665f650811d992b37a` |

Upstream file names are `Font Awesome 7 Free-Solid-900.otf`,
`Font Awesome 7 Free-Regular-400.otf` and `Font Awesome 7 Brands-Regular-400.otf`.

## Glyphs used

Codepoints were read from the OTFs' own `cmap` tables and cross-checked against
the font identifiers the reference PDF uses for each icon, because the same
picture often exists in more than one style:

| Icon | Codepoint | Style | Shown for |
|---|---|---|---|
| `location-dot` | `U+F3C5` | Solid 900 | location |
| `phone` | `U+F095` | Solid 900 | phone |
| `envelope` | `U+F0E0` | **Regular 400** | email (note: `U+F0E5`/`U+2709` are the *Solid* envelope) |
| `link` | `U+F0C1` | Solid 900 | website |
| `linkedin` | `U+F08C` | Brands | LinkedIn links |
| `github` | `U+F09B` | Brands | GitHub links |
| `x-twitter` | `U+E61B` | Brands | X links |

Each is drawn at `0.9em` followed by `0.05cm` of space, as RenderCV's
`connection-with-icon` does. The label text is always printed next to the icon,
so the contact line still reads correctly if a viewer drops the glyphs.

## How they are loaded

Only when the Classic template is selected: the three files are declared in that
template's `fonts` list in `src/templates/registry.ts` and served from this app's
own origin. Nothing is fetched from a CDN.
