# Resume Generator

An ATS-friendly resume generator that runs entirely in the browser. Pick a
template, fill in a form, watch the preview update, and export a PDF with real
selectable text — or an editable DOCX.

No account, no backend, no database, no AI. Resume data never leaves the device.

**Status: phase 4 (three PDF templates).** Three templates with a picker, a full
editor with autosave, a live preview, PDF export, an editable DOCX export, and
JSON backup/restore. More templates are planned — see [Roadmap](#roadmap).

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

resume data ──► block description ──► docx (loaded on demand) ──► .docx file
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
| `src/model/sample.ts` | The sample resume a first visit starts from |
| `src/model/sections.ts` | Pure operations: reorder, add, delete, normalize |
| `src/model/draft.ts` | Forgiving draft/backup encoding and decoding |
| `src/model/validate.ts` | Field-level issues and completeness hints |
| `src/storage/local.ts` | localStorage draft storage, with readable failures |
| `src/editor/` | The form: basics, entries, skills, projects, custom sections |
| `src/preview/usePreview.ts` | Debounced, stale-safe compile loop |
| `src/components/` | Preview pane, backup menu, download helpers |
| `src/templates/faangpath.typ` | Typst port of the FAANGPath Simple layout |
| `src/templates/engineeringresumes.typ` | Typst re-creation of RenderCV's `engineeringresumes` theme |
| `src/templates/classic.typ` | Typst re-creation of RenderCV's default `classic` theme |
| `src/templates/icons/fontawesome7/` | The Font Awesome Free SVG icons the Classic template inlines |
| `src/templates/registry.ts` | Template metadata, licences, credit and the fonts each template needs |
| `src/components/TemplatePicker.tsx` | The PDF template picker |
| `src/docx/blocks.ts` | Resume → document blocks: order, headings, skipped blanks, link safety |
| `src/docx/render.ts` | Blocks → Word document (headings, bullets, tab-aligned dates) |
| `src/docx/export.ts` | Lazily loads `docx` and packs the file |
| `src/typst/engine.ts` | Environment-agnostic compiler/renderer wrapper |
| `src/typst/browser.ts` | Same-origin wasm and font loading for the browser |
| `scripts/prepare-typst-wasm.mjs` | Copies the wasm modules into `public/typst/` |
| `src/App.tsx` | Preview, render status and PDF download |
| `licenses/` | Licence texts and attribution for templates and fonts |
| `docs/` | Rendered example output and [the DOCX export](docs/docx-export.md) |
| `tests/e2e/` | Playwright specs for the main flows |
| `.github/workflows/ci.yml` | CI: build, unit tests, Playwright |

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm test         # Vitest: schema, editor, real PDF assertions, DOCX XML
```

`dev`, `build` and the wasm copy run through `scripts/prepare-typst-wasm.mjs`,
which copies the two Typst wasm modules from `node_modules` into `public/typst/`
(ignored by Git, because they are build inputs, not source).

Requires Node 20 or newer.

## Editing, autosave and backups

- **Sample data is labelled.** A first visit opens the fictional sample resume
  with a “Sample data” badge and a note in the editor, plus a one-click
  **Start blank** that discards the sample (no confirmation needed, because
  nothing of the user's is lost) and saves the blank resume, so a reload stays
  blank. Editing any field removes the label.
- **Every keystroke is kept.** The draft is stored as typed, so an unfinished
  link or a half-written sentence is never rejected, dropped or rewritten. Strict
  validation only runs when rendering or exporting.
- **Autosave** writes to `localStorage` (`resume-generator/draft`) 300 ms after
  the last edit. If the browser refuses the write — storage full, cookies
  blocked — the app keeps the in-memory draft, says so in the header, and warns
  before you close the tab.
- **Preview** waits for a pause in typing, keeps the last good render on screen
  while the next one compiles, and discards results from an older draft so a slow
  compile can never replace a newer one.
- **Destructive actions ask first.** Deleting an entry or a custom section offers
  an undo for a few seconds; clearing everything and restoring a backup need an
  explicit confirmation.
- **Backups** are a single JSON file with the draft inside. Importing validates
  the file and shows a confirmation; a wrong or corrupt file leaves the current
  resume untouched.
- **Recovery.** If a stored draft cannot be decoded at all, the app does not
  overwrite it: it starts from a blank resume and offers the raw saved data for
  download.

## DOCX export

**Download DOCX** writes an editable Word document from the same data as the
PDF, in the browser. It has one column, real paragraphs, Word's Heading 1 style
for each section, a real bullet list for experience and custom sections, and
links limited to the same `http`, `https` and `mailto` URLs the PDF allows. It
uses the editor's section and entry order, including custom sections, and skips
blank fields and empty sections.

The `docx` library is not part of the first page load: it is a separate chunk,
fetched from this app's own origin the first time someone exports, with a
progress line and a **Try again** button if the load or the write fails. The
export always uses the current draft, so the file contains the latest keystrokes
even when the debounced preview has not caught up yet.

See [docs/docx-export.md](docs/docx-export.md) for the exact structure and the
things that are *not* verified — chiefly opening the file in Word, Google Docs or
LibreOffice, none of which exist in this environment.

## What is verified

`npm test` runs 120 tests: the schema, section operations, draft decoding,
storage failures, the editor UI (jsdom), the real compiler — the sample resume is
compiled through the same engine the browser uses and the PDF is inspected with
pdf.js — and the DOCX export, whose generated file is unzipped and its XML
checked:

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
| Editor wiring: typing, autosave, debounce, undo | ✅ jsdom integration tests with a stub engine |
| Older compiles never overwrite newer ones | ✅ out-of-order engine responses are ignored |
| Real engine inside the React app | ✅ the app renders the real Typst SVG in jsdom |
| Backup round trip, invalid files, confirmations | ✅ importing validates before replacing |
| Draft survives a reload | ✅ storage round trip, plus a Playwright spec |
| No network requests while editing | ✅ the only fetches are same-origin `/typst/`, `/fonts/` and `/assets/` |
| DOCX is a valid package | ✅ zip with `document.xml`, `styles.xml`, `numbering.xml`, every part well-formed XML |
| DOCX structure | ✅ Heading 1 per section in stored order, `<w:numPr>` bullets, no tables, text boxes, drawings or images |
| DOCX links | ✅ external hyperlink relationships, `http`/`https`/`mailto` only, no `javascript:` or `data:` |
| DOCX characters | ✅ control characters removed, non-English text and emoji preserved, `&`/`<` escaped |
| DOCX content rules | ✅ section and entry order, custom sections, blank fields and empty sections skipped, 20-entry resume complete |
| DOCX export wiring | ✅ uses the latest edit before the preview updates, blocked by the same validation as the PDF, progress and retry |

Measured in Node on the sample resume (browser timings will differ slightly):

| Metric | Value |
|---|---|
| Compile to vector | ~225 ms |
| Render SVG preview | ~45 ms |
| Compile to PDF | ~80–120 ms |
| PDF size | ~42 KB |
| Compiler wasm | 28.3 MB raw / 10.8 MB gzip (hashed, immutable, cached) |
| Renderer wasm | 972 KB raw / 360 KB gzip |
| App JS | 391 KB raw / 119 KB gzip (the DOCX writer is a separate 282 KB / 84 KB gzip chunk) |
| Fonts | 2.6 MB |

The compiler wasm is the dominant cost and is fetched lazily, only when the
first preview is rendered. Server-side compression (Vercel does this by default)
should bring it under ~10 MB over the wire; a first visit on a slow connection
will take a few seconds.

### Not yet tested

- **The DOCX in a real word processor.** Nothing here can open the file in
  Microsoft Word, Google Docs or LibreOffice, so its appearance after pagination
  and whether those programs show a repair prompt are unverified. The tests
  prove the XML is well formed and structured the way those programs expect.
- **The Playwright suite is run in CI, not here.** This sandbox blocks the
  browser download, so `npm run test:e2e` cannot run locally; it runs on every
  push. The nine specs (including the DOCX download) are only proven by a green
  CI run, which this phase's work is waiting on.
- Behaviour in Safari and Firefox. Only Chromium is configured.
- Real ATS parsers, for either format. The tests show the PDF carries selectable
  text, correct reading order and link annotations, and the DOCX carries real
  headings, paragraphs, bullets and hyperlinks — which is what such systems need
  — but **no project can guarantee how a particular ATS will parse a resume.**

## Templates

| Template | Status | Licence |
|---|---|---|
| FAANGPath Simple | implemented | CC BY 4.0 |
| Engineering Resumes | implemented (phase 4) | MIT (inspired by RenderCV), XCharter fonts |
| Classic | implemented (phase 4) | MIT (inspired by RenderCV), Source Sans 3 (OFL 1.1), Font Awesome Free 7 vector icons (CC BY 4.0) |
| Yuan's Resume | planned | to verify |
| Deedy Reversed | planned | to verify |

Each template's source and font licences are checked and recorded in
`licenses/` before it is added. The FAANGPath port and both RenderCV-inspired
templates list the changes made relative to the original, as CC BY 4.0 and MIT
require; the Font Awesome icons in the Classic template are vector SVG, not a
font, and are credited as CC BY 4.0 both in the app and in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

How templates, fonts and the picker work — including how fonts are loaded only
when a template is selected, and a measured comparison with RenderCV's own
example PDFs — is in [`docs/templates.md`](docs/templates.md). Both comparisons
are against the upstream example PDFs; the Overleaf listing of the Engineering
Resumes template could not be reached from the build environment and has **not**
been compared. No Overleaf page is involved in the Classic template at all.

![The Engineering Resumes reference next to this app's output](docs/templates-comparison.png)

![The Classic reference next to this app's output](docs/classic-comparison.png)

## Roadmap

1. **Phase 1 — proof of concept (done).** FAANGPath template, sample data, live
   preview, PDF download, PDF quality tests.
2. **Phase 2 — editor (done).** Form with validation, add/edit/delete/reorder
   sections and entries, custom sections, autosave to `localStorage`, JSON backup
   and restore, clear-data, CI workflow.
3. **Phase 3 — DOCX export (done).** Editable Word document with the same
   content, order and links as the PDF, generated in the browser.
4. **Phase 4 — more templates (this phase).** Engineering Resumes and Classic
   (both inspired by RenderCV), each with its own licence review, bundled fonts
   loaded only when it is selected, a template picker and a measured visual
   comparison with the reference.
5. **Phase 5 — polish.** Accessibility, mobile layout, error messages,
   deployment notes, and the parts of CI that need a real browser.

## Privacy

The app has no backend, no analytics and no third-party requests at runtime.
Typst, its wasm modules, the fonts and the DOCX writer are all served from the
same origin as the app. Resume data stays in the browser, and exporting a
`.docx` is a local operation: the file is assembled in the tab and handed to the
browser as a blob.

Two URLs from typst.ts appear in the bundle and are worth naming, because they
are *not* used: `cdn.jsdelivr.net/gh/typst/typst-assets` is the default font CDN
that `loadFonts(..., { assets: false })` disables, and `packages.typst.org` is
the Typst package registry, which is only consulted when a template imports a
`@preview` package — ours imports none. A test asserts that every request the
app makes is a same-origin `/typst/`, `/fonts/` or `/assets/` URL, and that
editing a field makes no request at all.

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
