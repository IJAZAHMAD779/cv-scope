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
