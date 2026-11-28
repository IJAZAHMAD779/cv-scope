# The site: direction, routes and what still needs a human

Phase 6 turned the single-screen app into a small site around the editor and gave
every screen one visual language. This note records the decisions, so a later
change can be judged against them, and lists what the agent could not verify.

## Direction

Set once, following the unslop skill (CC BY 4.0, Damir Sokolovsky):

- **Product** — a browser typesetter for resumes; the draft never leaves the device.
- **Character** — exact, letterpress, a little dry. No exclamation marks, no
  "supercharge", no rockets.
- **World** — a composing room: paper stock, ink, brass rules, crop marks, a folio
  line under a plate.
- **Moments** — the proof appearing while you type; the PDF arriving; the folio
  line confirming the draft is local.
- **Signature** — crop marks around the demo plate, and a mono folio line
  (`.folio`) for every piece of metadata.

Tokens (all in `src/index.css`): paper `#f4efe4`, card `#fbf8f0`, ink `#1a1814`,
ink-soft `#4c463c`, ink-muted `#6c6457`, rule `#d9cfbd`, rule-strong `#c4b7a0`,
accent `#8a2f1c` (deep `#6d2415`, soft `#f1e2da`), ok/warn/danger for statuses.
Display type is a system serif (Iowan / Palatino / Georgia); body is the system
sans; metadata is the system mono. No web fonts are downloaded for the site
itself — the template fonts still load only inside the editor.

Rules the screens follow: one accent, used for the primary action and the active
template; 4 px spacing grid; 8 px controls, 14 px cards; 1 px rules instead of
shadows for structure (one soft shadow under the demo plate); no hue gradients,
glows, emoji or icon fonts; exactly one entrance animation per page, disabled by
`prefers-reduced-motion`; every interactive control has a visible focus ring and a
44 px touch target on phones.

## Routes

| Path | Component | Notes |
|---|---|---|
| `/` | `src/pages/Landing.tsx` | Hero, demo, how it works, templates, local data |
| `/app` | `src/App.tsx` (lazy) | The editor; owns the engine, storage, exports |
| `/privacy` | `src/pages/Privacy.tsx` (lazy) | Facts and caveats in `docs/legal-review.md` |
| `/terms` | `src/pages/Terms.tsx` (lazy) | Pakistan law; the forum is an open decision |
| anything else | `src/pages/NotFound.tsx` | Real 404 from `dist/404.html` on Vercel |

`vercel.json` rewrites only the four app paths (with and without trailing slash)
to the shell. No catch-all, no `/api` function: `/api/analyze` is a 404 like any
other unknown URL, which `tests/unit/vercel.test.ts` and `tests/e2e/site.spec.ts`
both guard.

## The demo

`src/site/EditorDemo.tsx` uses the vendored Stageshow stage (`src/stageshow/`,
MIT) at a 760 × 470 design size, with a 360 × 430 compact design below 520 px of
container width. The script types a name, selects Classic, presses Download PDF
and shows the saved file, then resets off-camera. The poster (reduced motion, or
no script) is the same story as a still: name typed, Classic chosen, `resume.pdf`
present. `tests/unit/editor-demo.test.tsx` renders that poster in jsdom, so a
blank hero fails the unit suite as well as CI.

The demo is an illustration, labelled as one in the caption. It is not a
screenshot, and the kit's own app icons and brand marks are not used.

## Added tests

- `tests/unit/routes.test.ts` — path normalisation and the route table.
- `tests/unit/vercel.test.ts` — rewrites, no catch-all, no `api/`, postbuild step.
- `tests/unit/site.test.tsx` — the legal pages' facts: controller, contact route,
  storage key, host logs, governing law, no ATS promise, no email address.
- `tests/unit/editor-demo.test.tsx` — the demo's poster and script targets.
- `tests/e2e/site.spec.ts` — landing, navigation, legal pages, 404s, skip link,
  360 px fit, and the assertion that `/` fetches no wasm.
- `tests/e2e/mobile.spec.ts` — one added test for the landing page on a phone.

Existing specs now start at `/app`; their assertions are unchanged.

## What could not be verified here

The agent's sandbox has no browser, no route to Vercel and no display, so the
following are for CI, the owner's browser, or both:

1. **Visual result.** No screenshot of the new pages was produced locally. CI runs
   the Playwright suites in Chromium and at a Pixel 7 viewport; those prove
   layout, focus order, contrast and no sideways scroll, not taste.
2. **The animated loop.** It runs only in a browser; jsdom proves the poster and
   the targets, not the choreography. Watch it once with and once without
   "reduce motion".
3. **Deployed 404 status.** `curl` checks are in `docs/legal-review.md`;
   `vite preview` cannot reproduce Vercel's 404 handling.
4. **Real assistive technology, zoom and reflow, high-contrast mode** — still
   manual, as listed in `README.md` §Accessibility.
5. **Bundle size on a cold cache.** The landing chunk is JavaScript + CSS only;
   the engine stays with `/app`. Measure with the field tooling, not here.
