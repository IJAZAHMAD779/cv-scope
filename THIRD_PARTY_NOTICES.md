# Third-party notices

This project builds on the following work. All of it is redistributed under the
licences listed here, and the corresponding licence texts are in `licenses/`.

## Typst

- Typst compiler, compiled to WebAssembly by typst.ts.
- Version: 0.7.0 line, as bundled with `@myriaddreamin/typst.ts`.
- Licence: Apache-2.0 — see [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt).
- Upstream: <https://github.com/typst/typst>

## typst.ts

- `@myriaddreamin/typst.ts`, `@myriaddreamin/typst-ts-web-compiler`,
  `@myriaddreamin/typst-ts-renderer` 0.7.0.
- Licence: Apache-2.0 — see [`licenses/Apache-2.0.txt`](licenses/Apache-2.0.txt).
- Upstream: <https://github.com/Myriad-Dreamin/typst.ts>

The wasm modules are copied into `public/typst/` by
`scripts/prepare-typst-wasm.mjs` and served from this app's own origin; nothing
is loaded from a CDN at runtime.

## New Computer Modern fonts

- NewCM10 Regular / Bold / Italic / BoldItalic, served from `public/fonts/`.
- Regular: GPL-3.0-or-later with Font and Distribution exceptions.
  Bold, Italic, BoldItalic: GUST Font License (LPPL 1.3c-or-later).
- Full text: [`licenses/typst-assets-NOTICE.txt`](licenses/typst-assets-NOTICE.txt).
- Details: [`licenses/NEW-COMPUTER-MODERN.md`](licenses/NEW-COMPUTER-MODERN.md).

## FAANGPath Simple Template (CC BY 4.0)

- Template design by FAANGPath, licensed CC BY 4.0.
- Ported to Typst; the changes are listed in
  [`licenses/FAANGPATH-SIMPLE.md`](licenses/FAANGPATH-SIMPLE.md).

## RenderCV Engineering Resumes template (MIT)

- Second template: `src/templates/engineeringresumes.typ`, a re-creation of
  RenderCV's `engineeringresumes` theme for this app's data model.
- Upstream: <https://github.com/rendercv/rendercv>, commit
  `1d4b87bc427e4cf61c0ef49623c971b0e2224708`; Typst package `@preview/rendercv`
  0.3.0 (compiler 0.14.0) was read, **not** vendored or imported.
- Licence: MIT — [`licenses/RENDERCV-LICENSE.txt`](licenses/RENDERCV-LICENSE.txt)
- Details, including what was and was not taken: [`licenses/RENDERCV.md`](licenses/RENDERCV.md)

## Engineering Resumes design (MIT)

- The design RenderCV's theme re-creates: <https://github.com/sb2nov/resume>.
- Licence: MIT — [`licenses/SB2NOV-RESUME-LICENSE.txt`](licenses/SB2NOV-RESUME-LICENSE.txt)
- Details: [`licenses/SB2NOV-ENGINEERING-RESUMES.md`](licenses/SB2NOV-ENGINEERING-RESUMES.md)

## XCharter fonts

- `XCharter-Roman.ttf`, `XCharter-Bold.ttf`, `XCharter-Italic.ttf`
  (Version 1.221), served from `public/fonts/xcharter/`, downloaded only when
  the RenderCV Engineering Resumes template is selected.
- Font licence: **Bitstream Charter free licence** (free to use, copy, modify,
  sublicense, sell and redistribute), with the notice kept intact and the
  Charter trademark acknowledged. XCharter's own support files are LPPL-1.3, but
  none are shipped here.
- Full notice, file hashes and provenance:
  [`licenses/xcharter/LICENSE-XCharter.txt`](licenses/xcharter/LICENSE-XCharter.txt)
  and [`licenses/XCHARTER.md`](licenses/XCHARTER.md).
- BITSTREAM CHARTER is a registered trademark of Bitstream Inc.

## docx (DOCX export)

- `docx` 9.16.1 — writes the Word file in the browser.
- Licence: MIT — see [`licenses/docx.md`](licenses/docx.md).
- Upstream: <https://github.com/dolanmiu/docx>
- Its transitive dependency `fflate` (0.8.3, MIT) zips the package; `fflate` is
  also a development dependency here, because the tests unzip the output.
- Loaded as a separate chunk, from this app's own origin, only when the user
  presses **Download DOCX**.

## npm dependencies

Runtime: React, React DOM, Zod, Tailwind CSS, typst.ts packages, docx.
Development: Vite, TypeScript, Vitest, Playwright, pdfjs-dist and fflate (used
only in tests).
Their licences are recorded in `package-lock.json` and in each package.
