# Source Sans 3 — provenance and licence

The **Classic** template is set in Source Sans 3, which is the typeface the
RenderCV classic theme specifies (`font_family: Source Sans 3`).

| | |
|---|---|
| Family | Source Sans 3 (Regular, Bold, Italic) |
| Upstream | <https://github.com/adobe-fonts/source-sans> |
| Version read | tag `3.052` (commit `e48284461cedd43cea471588bdb64bb1ddaa529a`), `TTF/` directory |
| Fetched | 2026-11-27, with the GitHub contents API (base64 blob download) |
| Licence | **SIL Open Font License 1.1**, with the Reserved Font Name “Source” — full text in [`sourcesans3/OFL.txt`](sourcesans3/OFL.txt) |
| Copyright | Copyright 2010–2024 Adobe (<https://github.com/adobe-fonts/source-sans>) |
| Embedding bits | `fsType` 0 (“installable embedding”) in all three files, so embedding in a PDF is permitted |
| Changed | **No.** The files are byte-for-byte the upstream TTFs; nothing is renamed, subset on disk, converted or modified |

## Files shipped

| File | Bytes | SHA-256 | Upstream blob |
|---|---|---|---|
| `public/fonts/sourcesans3/SourceSans3-Regular.ttf` | 431,196 | `4644c81b86ec9caaa76b634889968ed3c4f4f52f054855933acc7c2b21e53b0f` | `c5dd0b88cc8ff4edd7ebdcefee0290df15529657` |
| `public/fonts/sourcesans3/SourceSans3-Bold.ttf` | 428,176 | `9214b9d95e4231c609802815c2646c98174e2102d0d37f88978a7f8e71006e6a` | `TTF/SourceSans3-Bold.ttf` at the same tag |
| `public/fonts/sourcesans3/SourceSans3-It.ttf` | 315,812 | `192afd78f0f54a3c69eaf02d43f4d9a821e9d6110e41d3d25d61a7385cd580e4` | `TTF/SourceSans3-It.ttf` at the same tag |

The Reserved Font Name “Source” only restricts *modified* versions: this project
does not modify the fonts, so no renaming is required. Typst embeds a subset of
each face in the PDF it produces, which the OFL allows.

## How they are loaded

Only when the Classic template is selected — they are declared in the template's
`fonts` list in `src/templates/registry.ts`, so a reader using FAANGPath never
requests them. They are served from this app's own origin (`public/fonts/`);
nothing is fetched from a font CDN or a font service.
