# Notices

This directory is a subset of Stageshow, the demo kit by Benji Taylor
(<https://github.com/benjitaylor/skills>), MIT licensed — see `LICENSE` and
[`licenses/STAGESHOW-MIT.txt`](../../licenses/STAGESHOW-MIT.txt).

## What is vendored

Only the stage and act core, imported file by file:

`stage.tsx`, `act.ts`, `measure.ts`, `ease.ts`, `reduced-motion.ts`, `looks.ts`,
`util.ts`, `clock.ts`, `cursor.tsx`, `cursors.tsx`, `keys.tsx`, and their CSS.

Nothing else from the kit is copied in. In particular:

- **No app icons or brand marks.** `assets/app-icons.ts` and `kit/brands/` are
  not MIT and are not part of this repository; no product logos, screenshots or
  OS artwork appear in CV Scope.
- **No example scenes.** The landing demo in `src/site/EditorDemo.tsx` is
  authored for this product against the stage API.
- **No fonts.** The kit's type stack is used as a fallback only; CV Scope's own
  tokens set the type.

## Changes

The vendored files are the upstream source with strictness fixes only, made so
the files compile under this repository's `strict` + `noUncheckedIndexedAccess`
TypeScript settings: non-null assertions where the kit's own invariants already
hold, a default value for two offset parameters, and an early return for an
empty observer entry. No behaviour was changed, and no kit feature was removed.
