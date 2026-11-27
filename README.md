# Resume Generator

An ATS-friendly resume generator that runs entirely in the browser. Pick a
template, fill in a form, watch the preview update, and export a PDF with real
selectable text — or an editable DOCX.

No account, no backend, no database, no AI. Resume data never leaves the device.

**Status: phase 1 (proof of concept).** One template, sample data, live preview
and PDF export work. The editor, DOCX export and the remaining templates are
planned — see [Roadmap](#roadmap).

![FAANGPath Simple template rendered by the app](docs/sample-faangpath.png)

## Why Typst

The templates this project reproduces were written in LaTeX. LaTeX in the
browser means a TeX distribution measured in gigabytes; a server-side LaTeX
service would break the "nothing leaves your device" promise.

[Typst](https://typst.app) is a modern typesetting language that compiles to
WebAssembly. Its browser build is about 28 MB (≈11 MB compressed, cached after
the first visit), it needs no TeX installation, and it produces a PDF with real
text, embedded fonts, link annotations and a sane reading order — which is what
matters for ATS parsing.

## How it works

```
resume data (TypeScript)  ──►  Zod validation  ──►  JSON string
                                                      │
                                    ┌─────────────────┘
                                    ▼
                       Typst program  +  JSON input
                                    │  (wasm, in a worker-free main thread for now)
                                    ▼
                    vector artifact ──► SVG preview
                                    └─► PDF file
```

The data model is independent of templates. A template is a single Typst program
that reads its content from `sys.inputs`:

```typst
#let data = json(bytes(sys.inputs.at("resume")))
```

Because the data arrives as a JSON *value* and is rendered as strings, user text
can never become Typst markup or execute code. There is no string interpolation
of user input into template source, and links are restricted to `http`, `https`
and `mailto` by the schema before they reach a template.

### Source layout

| Path | What lives there |
|---|---|
| `src/model/resume.ts` | The resume schema (Zod), URL safety rules, helpers |
| `src/model/sample.ts` | The sample resume used by the phase-1 preview |
| `src/templates/faangpath.typ` | Typst port of the FAANGPath Simple layout |
| `src/templates/registry.ts` | Template metadata, licences and credit |
| `src/typst/engine.ts` | Environment-agnostic compiler/renderer wrapper |
| `src/typst/browser.ts` | Same-origin wasm and font loading for the browser |
| `scripts/prepare-typst-wasm.mjs` | Copies the wasm modules into `public/typst/` |
| `src/App.tsx` | Preview, render status and PDF download |
| `licenses/` | Licence texts and attribution for templates and fonts |
| `docs/` | Rendered example output |

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm test         # Vitest: schema tests and real PDF assertions
```

`dev`, `build` and the wasm copy run through `scripts/prepare-typst-wasm.mjs`,
which copies the two Typst wasm modules from `node_modules` into `public/typst/`
(ignored by Git, because they are build inputs, not source).

Requires Node 20 or newer.

## What is verified

`npm test` compiles the sample resume through the same engine the browser uses
and inspects the resulting PDF with pdf.js:

| Check | Result |
|---|---|
| Text is selectable, not an image | ✅ extracted text matches the input |
| Reading order | ✅ section headings and their body text appear in order |
| Links are clickable annotations | ✅ 4 links (`mailto:` + `https:`) |
| Page geometry | ✅ US Letter, 612 × 792 pt, 144 pt text width |
| Multiple pages | ✅ a 12-entry resume flows onto extra pages |
| Long input stays valid PDF | ✅ every page keeps Letter width |
| User text cannot inject Typst | ✅ markup is printed verbatim, no injected links |
| Unsafe link schemes rejected | ✅ `javascript:` and friends fail validation |

Measured in Node on the sample resume (browser timings will differ slightly):

| Metric | Value |
|---|---|
| Compile to vector | ~225 ms |
| Render SVG preview | ~45 ms |
| Compile to PDF | ~80–120 ms |
| PDF size | ~42 KB |
| Compiler wasm | 28.3 MB raw / 10.8 MB gzip (hashed, immutable, cached) |
| Renderer wasm | 972 KB raw / 360 KB gzip |
| App JS | 352 KB raw / 108 KB gzip |
| Fonts | 2.6 MB |

The compiler wasm is the dominant cost and is fetched lazily, only when the
first preview is rendered. Server-side compression (Vercel does this by default)
should bring it under ~10 MB over the wire; a first visit on a slow connection
will take a few seconds.

### Not yet tested

- The Playwright end-to-end flow: no browser is available in the current
  development sandbox, so the UI itself has only been exercised through the
  engine tests plus manual checks of the built output.
- Behaviour in Safari and Firefox.
- Real ATS parsers. The tests show that the PDF carries selectable text,
  correct reading order and link annotations, which is what such systems need,
  but **no project can guarantee how a particular ATS will parse a resume.**

## Templates

| Template | Status | Licence |
|---|---|---|
| FAANGPath Simple | implemented | CC BY 4.0 |
| RenderCV Engineering Resumes | planned | to verify |
| RenderCV Classic | planned | to verify |
| Yuan's Resume | planned | to verify |
| Deedy Reversed | planned | to verify |

Each template's source and font licences are checked and recorded in
`licenses/` before it is added. The FAANGPath port also lists the changes made
relative to the original, as CC BY 4.0 requires.

## Roadmap

1. **Phase 1 — proof of concept (done).** FAANGPath template, sample data, live
   preview, PDF download, PDF quality tests.
2. **Phase 2 — editor.** Form with validation, add/edit/delete/reorder sections
   and entries, custom sections, autosave to `localStorage`, JSON backup and
   restore, clear-data.
3. **Phase 3 — DOCX export.** Editable document with the same content and links.
4. **Phase 4 — more templates**, one at a time, each with its own licence review
   and visual comparison.
5. **Phase 5 — polish.** Accessibility, mobile layout, error messages,
   Playwright tests, CI, deployment notes.

## Privacy

The app has no backend, no analytics and no third-party requests at runtime.
Typst, its wasm modules and the fonts are all served from the same origin as the
app. Resume data stays in the browser.

## Deployment

The build is a static bundle (`dist/`), so any static host works. On Vercel:
framework preset **Vite**, build command `npm run build`, output directory
`dist`. No environment variables are needed.

`vite.config.ts` uses the default base path, so the app can also be served from a
sub-path by setting `base`.

## Licence

The source code of this project is MIT licensed — see [LICENSE](LICENSE).
Templates and fonts keep their own licences: see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
