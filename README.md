# CV Scope

*(Repository name: `Resume-Analyzer`. The product is called CV Scope everywhere in the app.)*

Write a resume in the browser, watch it typeset as you type, and export a PDF with
real selectable text or an editable DOCX. Three templates, autosave, and a live
preview produced by [Typst](https://typst.app) compiled to WebAssembly — inside
the tab.

No account, no backend, no database, no analytics. The draft lives in this
browser's local storage on this device, and nothing you type is uploaded.

**Status: phase 6 — site redesign.** Phases 1–4 delivered the editor, the PDF and
DOCX exports and the three templates; phase 5 added production-build end-to-end
tests, accessibility work, error and retry paths and these docs; phase 6 added
the landing page, the `/app` and legal routes, the 404 document and one design
direction across every screen. The resume templates were not touched in phase 6.
End-to-end suites run in CI only — see
[Production testing](#production-testing).

![FAANGPath Simple template rendered by the app](docs/sample-faangpath.png)

Every screenshot in this repository uses the fictional sample resume that ships
with the app (Alex Rivera); no real person's data appears anywhere.

## The site

Four documents, one shell, no server:

| Path | What it is |
|---|---|
| `/` | Landing page: the pitch, an animated demo of the editor, the three templates, where the draft is stored |
| `/app` | The editor. This is the only place the Typst engine and the draft storage load |
| `/privacy` | Privacy policy — what is stored on the device, what the host logs, how to reach the operator |
| `/terms` | Terms of service — no ATS guarantee, content ownership, governing law (Pakistan) |

**Routing.** `src/router.tsx` is a small client-side router over real `<a href>`
links (`pushState` on navigation, `popstate` on back/forward). `vercel.json`
rewrites only those three non-root paths to `index.html`. There is no catch-all
rewrite and no serverless function, so every other path — `/nonsense`,
`/api/analyze`, `/app/settings` — is a genuine 404: Vercel serves `dist/404.html`
(the built shell) with a 404 status, and the client router renders the 404 page.
`scripts/postbuild.mjs` writes that file and fails the build if any server
output appears in `dist/`.

**The landing page does not load the compiler.** `/app` and its Typst runtime
are a separate chunk (`src/main.tsx` imports the editor with `lazy()`), so the
landing page never fetches the engine, the wasm or the template fonts. An
end-to-end test asserts that no `/typst/` or `.wasm` request is made on `/`.

**The demo** (`src/site/EditorDemo.tsx`) is an authored illustration built on the
Stageshow stage API (MIT, Benji Taylor; see `src/stageshow/NOTICE.md`), not a
screenshot and not a recording. It types a name, chooses Classic and exports a
PDF, then loops. Under `prefers-reduced-motion` it shows the last frame of that
story as a still. The figure is decorative and labelled as an illustration.

**Design direction** (from the unslop skill, CC BY 4.0 — credited in the footer
and in `THIRD_PARTY_NOTICES.md`): a composing room. Paper, ink, brass rules, crop
marks; one accent (oxblood) used in small doses; display serif over a system
sans; a mono folio line for metadata. No gradients, glows or emoji in the
interface, 4px spacing grid, 8px controls and 14px cards, and one entrance
animation that respects reduced motion.

## Why Typst

The templates this project reproduces were written in LaTeX. LaTeX in the browser
means a TeX distribution measured in gigabytes; a server-side LaTeX service would
break the "nothing leaves your device" promise.

Typst is a modern typesetting language that compiles to WebAssembly. Its browser
build is about 28 MB (≈10.8 MB compressed, cached after the first visit), needs no
TeX installation, and produces a PDF with real text, embedded fonts, link
annotations and a sane reading order.

## How it works

```
resume data (TypeScript)  ──►  Zod validation  ──►  JSON string
                                                      │
                                    ┌─────────────────┘
                                    ▼
                       Typst program  +  JSON input
                                    │  (wasm, compiled in the tab)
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
| `src/components/` | Preview pane, backup menu, download helpers, template picker |
| `src/templates/*.typ` | The three Typst templates |
| `src/templates/icons/fontawesome7/` | The Font Awesome Free SVG icons the Classic template inlines |
| `src/templates/registry.ts` | Template metadata, licences, credit and the fonts each template needs |
| `src/docx/` | Resume → blocks → Word document, and the lazy `docx` loader |
| `src/typst/engine.ts` | Environment-agnostic compiler/renderer wrapper |
| `src/typst/browser.ts` | Same-origin wasm and font loading for the browser |
| `scripts/prepare-typst-wasm.mjs` | Copies the wasm modules into `public/typst/` |
| `src/App.tsx` | Layout, autosave, exports, status and privacy note |
| `tests/e2e/` | Playwright specs: production, mobile, accessibility, resilience |
| `tests/unit/` | Colour maths for the contrast audit (with its own tests) |
| `licenses/`, `THIRD_PARTY_NOTICES.md` | Licence texts and attribution |
| `docs/` | Rendered comparisons, the DOCX notes and the [release plan](docs/release.md) |
| `.github/workflows/ci.yml` | CI: build, unit tests, Playwright |
| `vercel.json` | Cache and header rules for the deployment |

## Getting started

```bash
npm install
npm run dev              # http://localhost:5173
npm run build            # type-check + production build into dist/
npm test                 # Vitest: 187 tests in 14 files
npm run test:e2e:install # one-off: download Chromium for Playwright
npm run test:e2e         # Playwright against the production build
```

`dev`, `build` and the wasm copy run through `scripts/prepare-typst-wasm.mjs`,
which copies the two Typst wasm modules from `node_modules` into `public/typst/`
(ignored by Git: they are build inputs, not source).

Requires Node 20 or newer; CI runs Node 22.

## Editing, autosave and backups

- **Sample data is labelled.** A first visit opens the fictional sample resume
  with a “Sample data” badge, a note in the editor, and a one-click **Start
  blank** that discards the sample and saves the blank resume so a reload stays
  blank. Editing any field removes the label.
- **Every keystroke is kept.** The draft is stored as typed, so an unfinished link
  or a half-written sentence is never rejected, dropped or rewritten. Strict
  validation only runs when rendering or exporting.
- **Autosave** writes to `localStorage` (`resume-generator/draft`) 300 ms after
  the last edit, and flushes again when the tab is hidden. If the browser refuses
  the write — storage full, cookies blocked — the app keeps the in-memory draft,
  says so in the header, and warns before you close the tab.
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

**Download DOCX** writes an editable Word document from the same data as the PDF,
in the browser: one column, real paragraphs, Word's Heading 1 style per section, a
real bullet list, and links limited to the same `http`, `https` and `mailto` URLs
the PDF allows. It follows the editor's section and entry order and skips blank
fields and empty sections.

The `docx` library is not part of the first page load: it is a separate chunk
(282 KB, 82 KB gzipped), fetched from this app's own origin the first time someone
exports, with a progress line and a **Try again** button if the load or the write
fails. See [docs/docx-export.md](docs/docx-export.md) for the structure and for
what is *not* verified — chiefly opening the file in Word, Google Docs or
LibreOffice, none of which exist in this environment.

## Accessibility

The editor is built from labelled fields inside labelled sections, a real
`<fieldset>`/`<legend>` radio group for the template picker, `aria-live` status
text, `role="alert"` for errors and `aria-invalid`/`aria-describedby` linkage on
fields. Phase 5 added focus management and contrast work:

- **Focus follows the list.** Adding an entry, project, skill group, link or custom
  section moves focus into the new fields; deleting moves focus to the next
  delete button, or to the add button when the list empties. Before this, focus
  fell back to `<body>` and a keyboard user restarted at the top of the page.
- **Confirmations are keyboard-safe.** Opening “Clear all data” or a restore
  confirmation focuses **Cancel** (so Enter cannot destroy a draft), Escape closes
  the panel, and focus returns to the button that opened it.
- **Contrast.** Secondary text moved from slate-400/slate-500 to slate-600, which
  is 6.9:1 on the page background instead of 2.6:1/4.3:1; the field focus ring
  moved from slate-200 to slate-500 (4.7:1 against the field, over the 3:1 that
  non-text contrast requires); buttons and icon buttons now have a visible
  `focus-visible` ring.
- **Narrow screens.** Below the `lg` breakpoint the app shows one pane at a time
  with Editor/Preview tabs (`aria-pressed`), and the layout has no horizontal
  scroll at phone widths.

### Automated checks

`tests/e2e/accessibility.spec.ts` runs nine checks against the production build
with no accessibility dependency added. `axe-core` is deliberately not a
dependency, so the spec asserts what can be checked exactly:

| Check | How |
|---|---|
| Every input, textarea, select, button and link has an accessible name | Accessible-name computation in the page (`aria-label`, `aria-labelledby`, `<label for>`, wrapping label) |
| Invalid fields are linked to their message | `aria-invalid` + `aria-describedby` must resolve to an existing element |
| The template picker is a labelled radio group | One `<fieldset>` with a `<legend>`, three named radios |
| The preview is a named region; the page has one `h1` | Role queries |
| Tab order is document order | No positive `tabindex`; Tab from the first field reaches the next one; ten further stops all have names |
| Focus is visible | A ring or outline is painted, and the ring colour reaches 3:1 against the field |
| Focus after add/delete | Entries, projects, skill groups, links and custom sections |
| Confirmations | Cancel is focused, Escape closes, focus returns, data untouched |
| Text contrast meets WCAG AA | Every visible text node, with its background stack composited (translucent layers included) and the 4.5:1 / 3:1 thresholds |

The contrast maths lives in `tests/unit/colour.ts` so it can be unit tested — it
is, against published WCAG ratios and against the oklch values Tailwind v4 emits.
Errors, colours it cannot parse, are reported instead of skipped.

### What still needs manual testing

Automation cannot stand in for these, and none of them were done here (no screen
reader, no second browser and no phone in this environment):

- **Screen-reader speech** in NVDA + Firefox and VoiceOver + Safari: the sample
  banner, the “Saved”/“Not saved” status, the undo bar, the confirm panels, and
  how the Typst-rendered SVG preview is announced (it is a page of vector text,
  not a form).
- **Zoom and reflow** at 200% and 400% (WCAG 1.4.4 and 1.4.10), including whether
  the two-column editor reflows rather than scrolling sideways in a real browser.
- **High-contrast and forced-colours modes**, where background colours are
  overridden and the contrast audit's assumptions no longer hold.
- **Reduced motion**: the progress bar and hover states animate; nothing is gated
  on `prefers-reduced-motion` yet.
- **Focus indicators on the raw buttons** — the mobile Editor/Preview tabs, the
  Undo and Dismiss buttons — which rely on the browser's default outline rather
  than the `focus-visible` ring the shared `Button` uses.
- **Real devices**: iOS Safari and Android Chrome, including the one-pane layout
  and whether downloads work there. Playwright's mobile project emulates a Pixel 7
  viewport in Chromium, which is not the same thing.
- **Safari and Firefox** generally: CI only runs Chromium.

## Errors, loading and recovery

Phase 5 added end-to-end coverage for the failure paths, not just the happy one.

| Situation | What the app does |
|---|---|
| Engine (28 MB) downloading | Progress text and a `progressbar` until the first render |
| Engine or font download fails | `role="alert"` panel with the reason and a **Retry** that really re-fetches (the cached failed promise is cleared) |
| DOCX chunk fails to load, or the write fails | "The DOCX could not be created … Your resume is unchanged." with **Try again**, which resets the loader and re-downloads |
| Storage full (`QuotaExceededError`) | Header shows "Not saved: Browser storage is full…" as an alert; the draft keeps working in memory; a backup can still be downloaded; closing the tab warns |
| Storage blocked (`SecurityError`) | The load notice says local storage is blocked, offers the raw saved bytes, and starts from a blank resume |
| Bad backup file | `role="alert"` with the file name and "Your current resume is unchanged"; no confirmation panel appears |
| Invalid field | Export is refused before any work starts ("Fix this first: …") and no file is produced; the preview shows which field needs attention |

Speed is only quoted where it was measured. The numbers in
[Measured production sizes](#measured-production-sizes) come from the build
output and from `gzip -9`; the compile timings are Node measurements of the same
wasm modules. Nothing here claims a real-world first-paint time, because network
conditions are not reproducible in this environment.

## Production testing

`playwright.config.ts` no longer points at the dev server. Its `webServer` runs
`npm run build` and then `vite preview`, so specs exercise `dist/` exactly as a
host serves it: hashed asset names, no HMR client, real lazy chunks and the
compiled CSS. Two projects run:

- **chromium** (Desktop Chrome) — production, accessibility, resilience and the
  original flow specs;
- **mobile** (Pixel 7 viewport) — the narrow-screen specs.

Six spec files (43 existing tests plus the new site tests). What they cover beyond the original flow:

| Spec | Covers |
|---|---|
| `production.spec.ts` | Hashed assets and no dev client; all three templates render and their PDFs embed only their own font; DOCX of an edited draft; draft survives a reload; JSON backup round trip through a real file input; wasm fetched from this origin and each template's fonts only when chosen; **typing and exporting put no resume data on the network** (every request URL and body is inspected, and no websocket may open) |
| `accessibility.spec.ts` | The nine checks listed above |
| `resilience.spec.ts` | Slow engine download shows progress; aborted wasm and aborted font both fail loudly and recover on **Retry**; aborted DOCX chunk recovers on **Try again** and the file contains the edit; full and blocked storage; export refused for invalid input with no download |
| `mobile.spec.ts` | One pane at a time with working tabs, no horizontal scroll, download buttons on screen, the landing page fits a phone and its menu reaches the editor |
| `site.spec.ts` | The landing page has one `h1`, makes no compiler or wasm request, invents no social proof and fits 360 px; the skip link reaches `#main`; client-side navigation into the editor does not reload; legal pages open by URL and from the footer; `/nonsense`, `/api/analyze`, `/app/settings` and `/privacy/old` all show the 404 page without mounting the editor |
| `resume.spec.ts` | The original flows (typing, undo, reorder, reload, PDF text, DOCX, backups, template switching) — now against the production build |

Retries are `1` on CI and `0` locally: they exist for network flake on shared
runners, not to hide a failure. Traces and the HTML report are kept as a CI
artifact for seven days.

**These suites were not run in the environment where phase 5 was written.** The
sandbox blocks the browser binaries (`npx playwright install chromium` cannot
download Chromium), so only the specs' loading and TypeScript were checked
locally (`npx playwright test --list`) plus the colour maths by unit tests. The
browser results below come from the CI runs linked in the pull request.

## Measured production sizes

From `npm run build` in this repository (raw / `gzip -9`), on 2026-11-27:

| File | Raw | Gzip |
|---|---|---|
| `index.html` (and the identical `404.html`) | 585 B | 361 B |
| `assets/index-*.css` | 48.9 KB | 11.0 KB |
| `assets/index-*.js` (landing page + React + demo stage) | 278.5 KB | 90.1 KB |
| `assets/App-*.js` (editor shell, lazy) | 204.3 KB | 59.9 KB |
| `assets/dist-*.js` (DOCX writer, lazy) | 282.2 KB | 83.7 KB |
| wasm glue chunks | 46.7 + 25.2 KB | 9.1 + 6.4 KB |
| `typst/typst_ts_web_compiler_bg.wasm` | 28.3 MB | 10.8 MB |
| `typst/typst_ts_renderer_bg.wasm` | 972 KB | 355 KB |
| Fonts — New CM (FAANGPath) | 2.6 MB | — |
| Fonts — XCharter (Engineering Resumes) | 581 KB | — |
| Fonts — Source Sans 3 (Classic) | 1.1 MB | — |
| `dist/` total | 34 MB | — |

The landing page is **101 KB gzip** of JavaScript and CSS and nothing else: the
editor, the engine and the fonts are separate chunks. Opening `/app` adds the
60 KB editor chunk, then the compiler. A first visit to the default template
transfers roughly **13.5 MB** (the compiler's 10.8 MB gzipped plus 2.6 MB of
fonts, the app JS and CSS); other templates' fonts are never requested unless
that template is chosen, and the DOCX chunk only on export. Later visits
revalidate the HTML and re-use the fingerprinted assets.

## Caching

There is one header configuration in the repository: `vercel.json`. Vite
fingerprints everything in `/assets/`, so those files are cached for a year as
`immutable` — a new deploy produces new names, which is what stops a browser from
mixing two versions of the app. The HTML entry point (which names the current
hashes) is `must-revalidate`, and so are `/typst/` and `/fonts/`, whose file names
do *not* change between deploys: a stale compiler next to new app code would be
worse than an extra conditional request. `X-Content-Type-Options: nosniff` and
`Referrer-Policy: strict-origin-when-cross-origin` are set for every response.
The four app paths are rewrites to the HTML shell, and `404.html` (written by
`scripts/postbuild.mjs`) is `must-revalidate` like the shell it is copied from.

Two honest caveats: `vite preview` (used by the tests) sends `no-cache` for
everything, so the tests prove the app works, not the headers; and the header
rules can only be confirmed against a Vercel deployment. Section 1 of the
[release plan](docs/release.md) includes the `curl -sI` checks to run before
promoting anything. No Content-Security-Policy is set on purpose: Typst's wasm
needs `wasm-unsafe-eval` and blob workers, and a policy written blind would be
more likely to break the app than to protect it. That is a known gap.

## What is verified

`npm test` runs **187 tests in 14 files**: the schema, section operations, draft
decoding, storage failures (full, blocked, unreadable), the editor UI in jsdom,
the real compiler — the sample resume is compiled through the same engine the
browser uses and the PDF is inspected with pdf.js — the DOCX export, whose
generated file is unzipped and its XML checked, and the colour maths behind the
contrast audit.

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
| Storage full / blocked / unreadable | ✅ readable messages, draft kept in memory |
| Contrast maths | ✅ matches published WCAG ratios and Tailwind's oklch values |
| DOCX is a valid package | ✅ zip with `document.xml`, `styles.xml`, `numbering.xml`, every part well-formed XML |
| DOCX structure | ✅ Heading 1 per section in stored order, `<w:numPr>` bullets, no tables, text boxes, drawings or images |
| DOCX links | ✅ external hyperlink relationships, `http`/`https`/`mailto` only, no `javascript:` or `data:` |
| DOCX characters | ✅ control characters removed, non-English text and emoji preserved, `&`/`<` escaped |
| DOCX content rules | ✅ section and entry order, custom sections, blank fields and empty sections skipped, 20-entry resume complete |
| DOCX export wiring | ✅ uses the latest edit before the preview updates, blocked by the same validation as the PDF, progress and retry |
| Production bundle, three templates, downloads, drafts, backups, network isolation, retries, storage, a11y | ✅ Playwright — **in CI only**, see [Production testing](#production-testing) |

### Not tested

- **The DOCX in a real word processor.** Nothing here can open the file in
  Microsoft Word, Google Docs or LibreOffice, so its appearance after pagination
  and whether those programs show a repair prompt are unverified. The tests prove
  the XML is well formed and structured the way those programs expect.
- **The Playwright suites in the sandbox.** They are proven by CI, not locally;
  see the note in [Production testing](#production-testing).
- **The deployed headers.** `vercel.json` is reviewed and the rules are standard,
  but they were not observed on a live Vercel response from here.
- **Safari and Firefox.** Only Chromium is configured.
- **Real ATS parsers, for either format.** The tests show the PDF carries
  selectable text, correct reading order and link annotations, and the DOCX
  carries real headings, paragraphs, bullets and hyperlinks — which is what such
  systems need — but **no project can guarantee how a particular ATS will parse a
  resume.** Nothing here is claimed to be "ATS-proof", and nothing guarantees an
  exact match with the LaTeX originals of these templates: see
  [`docs/templates.md`](docs/templates.md) for the measured differences.

## Privacy

The app has no backend, no analytics and no third-party requests at runtime.
Typst, its wasm modules, the fonts and the DOCX writer are all served from the
same origin as the app. Exporting is a local operation: the file is assembled in
the tab and handed to the browser as a blob.

The app says this too, in a **"Where your data goes"** note at the bottom of the
editor: the resume is kept as a draft in this browser's local storage **on that
device only**, there is no account and no server copy, clearing site data deletes
the draft (a JSON backup is the only copy that survives), the ~28 MB engine is
downloaded from the site and cached by the browser without any resume content, and
rendering plus export happen in the tab.

The same facts are published as the site's [privacy policy](/src/pages/Privacy.tsx)
and [terms](/src/pages/Terms.tsx), with one difference in framing: those pages
also disclose what the *host* does. Vercel, like any web host, processes request
data (IP address, user agent, URL, time) to deliver and protect the site, and
may retain request logs; the policy says so and points at Vercel's own terms.
The app's own code stores nothing on the server and sets no cookies.

Two URLs from typst.ts appear in the bundle and are worth naming, because they are
*not* used: `cdn.jsdelivr.net/gh/typst/typst-assets` is the default font CDN that
`loadFonts(..., { assets: false })` disables, and `packages.typst.org` is the Typst
package registry, which is only consulted when a template imports a `@preview`
package — ours imports none. A test asserts that every request the app makes is a
same-origin `/typst/`, `/fonts/` or `/assets/` URL, and that editing a field makes
no request at all.

## Security review (phase 5)

- **Dependencies.** `npm audit` and `npm audit --omit=dev` both report **0
  vulnerabilities**, so no dependency needed changing and none was changed. The
  exact versions are pinned in `package-lock.json`.
- **Secret scan, working tree.** No AWS keys, GitHub tokens, Slack tokens, API-key
  shaped strings, private-key blocks or basic-auth URLs; no `.env`, `.pem`,
  `.npmrc`, `.netrc` or credential files are tracked. Results were checked by
  count only — no candidate value was printed.
- **Secret scan, full history.** All 32 commits (`git log --all -p`, 3.2 MB of
  patch) were scanned for the same patterns: none found. No
  env/credential-named file has ever been added.
- **Links.** Resume URLs must parse and must use `http`, `https` or `mailto`
  (`src/model/resume.ts`, unit tested); templates receive them as data. There is
  no `target="_blank"` anywhere in the app, and no user text is inserted as HTML —
  the single `dangerouslySetInnerHTML` renders the SVG that Typst produced locally
  from JSON.
- **Supply chain.** No CDN scripts, no `eval` of user input, no dependency is
  loaded at runtime from a third party; the wasm and fonts are copied into
  `public/` at build time and served from the app's own origin.

## Templates

| Template | Status | Licence |
|---|---|---|
| FAANGPath Simple | implemented | CC BY 4.0 |
| Engineering Resumes | implemented (phase 4) | MIT (inspired by RenderCV), XCharter fonts |
| Classic | implemented (phase 4) | MIT (inspired by RenderCV), Source Sans 3 (OFL 1.1), Font Awesome Free 7 vector icons (CC BY 4.0) |
| Yuan's Resume | planned | to verify |
| Deedy Reversed | planned | to verify |

Each template's source and font licences are checked and recorded in `licenses/`
before it is added, and the RenderCV-inspired templates list the changes made
relative to the original. The Font Awesome icons in the Classic template are
vector SVG, not an icon font, and are credited as CC BY 4.0 both in the app and in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

How templates, fonts and the picker work, and the measured comparison with
RenderCV's own example PDFs, is in [`docs/templates.md`](docs/templates.md). Both
comparisons are against the upstream example PDFs; the Overleaf listing of the
Engineering Resumes template could not be reached from the build environment and
has **not** been compared. No Overleaf page is involved in the Classic template.

![The Engineering Resumes reference next to this app's output](docs/templates-comparison.png)

![The Classic reference next to this app's output](docs/classic-comparison.png)

## Key decisions

- **Typst, not LaTeX.** A browser-sized TeX is not a thing; Typst compiles to
  wasm, and the PDF is produced locally.
- **JSON as a value, never as source.** Templates read `sys.inputs` with
  `json()`; user text cannot become markup. This is the reason no sanitising
  layer is needed for the PDF.
- **Same-origin everything.** The wasm modules, fonts and the DOCX chunk are
  bundled and served from the app itself, so "nothing leaves your device" is a
  testable property rather than a promise.
- **`localStorage` only.** No IndexedDB, no service worker, no server: the draft
  survives a reload and is deleted with site data. Failures are surfaced, never
  thrown.
- **The DOCX writer is lazy.** 282 KB that most visits never need.
- **Fingerprinted assets plus explicit cache rules** (`vercel.json`)
  so a deploy can never mix old and new files.
- **Production-build E2E, not dev-server E2E.** The dev server hides exactly the
  problems that reach users (module preload, chunk names, caching).
- **No `axe-core`.** The accessibility spec states its assertions explicitly
  instead of adding a dependency and a scanning step; the trade-off is recorded
  above as a manual-testing list.
- **Playwright timeouts stay long, retries stay at one on CI, and no assertion is
  skipped** — the engine really does download 28 MB on a cold runner.

## Roadmap

1. **Phase 1 — proof of concept (done).** FAANGPath template, sample data, live
   preview, PDF download, PDF quality tests.
2. **Phase 2 — editor (done).** Form with validation, add/edit/delete/reorder,
   custom sections, autosave, JSON backup and restore, clear-data, CI workflow.
3. **Phase 3 — DOCX export (done).** Editable Word document with the same
   content, order and links as the PDF, generated in the browser.
4. **Phase 4 — more templates (done).** Engineering Resumes and Classic (both
   inspired by RenderCV), each with its own licence review, bundled fonts loaded
   only when selected, a picker and a measured visual comparison.
5. **Phase 5 — polish (this phase).** Production-build Playwright coverage,
   accessibility work and its limits, error and retry paths, cache and header
   rules, privacy note, security scan of the code and the history, these docs and
   a release/rollback plan. No new features, no new templates.

Not planned: accounts, a server, analytics, or "ATS score" theatre.

## Deployment

The build is a static bundle (`dist/`), so any static host works. On Vercel:
framework preset **Vite**, build command `npm run build`, output directory
`dist`. No environment variables are needed (the app reads none). `vercel.json`
adds the page rewrites, the 404 document headers, and the cache and header rules
described above; `npm run build` ends with `scripts/postbuild.mjs`, which copies
`dist/index.html` to `dist/404.html` so unknown paths get the custom page with a
real 404 status.

`vite.config.ts` uses the default base path, so the app can also be served from a
sub-path by setting `base`.

**Release and rollback:** see [`docs/release.md`](docs/release.md) — review the
pull request, confirm CI by job, promote, verify, and how to roll back either by
promoting the previous deployment or by reverting the merge. Nothing in that plan
has been executed.

## How this was built

The code was written by an AI coding agent (Arena.ai Agent Mode) working from the
repository owner's instructions, in phases. The owner sets the scope, reviews each
phase, runs the preview and decides what ships; the agent writes the code, the
tests and the docs, and reports exactly what it could and could not verify.

For phase 5 that division matters, because the agent could not run a browser in
its sandbox: it wrote the end-to-end suites, checked that they load and type-check,
and left the browser results to CI. Where something could not be measured — the
deployed headers, a real screen reader, Word opening the DOCX, an ATS — this
README says so instead of guessing.

## Licence

This project's own source code — the TypeScript, CSS and tests written for it,
the Typst template files and these docs — is **MIT licensed**, as declared in
[`LICENSE`](LICENSE) and in `package.json` (`"license": "MIT"`). Both were added
in the scaffold commit `f59e54e`; the licence itself has been MIT ever since, and
the copyright line reads `Copyright (c) 2026 IJAZ AHMAD`.

**Third-party material keeps its own licences and is *not* covered by that MIT
licence.** That includes the template designs these files recreate (RenderCV is
MIT, the FAANGPath design is CC BY 4.0), the Typst compiler and typst.ts
(Apache-2.0), the bundled fonts (SIL Open Font License, GUST Font License or the
Bitstream Charter licence), Font Awesome Free's icons (CC BY 4.0) and the
Stageshow demo kit (MIT, Copyright (c) 2026 Benji Taylor). The visual direction
follows the unslop skill by Damir Sokolovsky (CC BY 4.0); its text is not
redistributed. Each item,
its version, its licence and the changes made to it are listed in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), with the full licence texts
in `licenses/`.
