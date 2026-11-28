# Release and rollback plan

Written for the first release of the new resume generator. **Nothing in this
document has been executed**: no merge, no tag, no production deployment, no
Vercel change, no change to `main` and no edit to pull request #1. It is the
checklist for whoever ships this, in the order the steps have to happen.

## Facts this plan relies on

Verified on 2026-11-27, and each one says how:

| Fact | How it was checked |
|---|---|
| Default branch is `main`; the only open pull request is **#1** | `gh pr list`, `gh api repos/…` |
| Production domain is **`https://cvscope.vercel.app`** and it currently serves the **old analyzer** (title “CV SCOPE — AI-Powered Resume Analyzer”) | The repository homepage field, and fetching the domain: it returns the old app's marketing page, not this one |
| The old analyzer's last commit on `main` is **`d921d1e`** (2026-09-24) | `git log main` |
| GitHub environments `Preview` and `Production` exist, with **no protection rules** | `gh api repos/…/environments` |
| CI runs on pull requests, pushes to `main` and by hand; jobs are `Types, build and unit tests` and `Playwright` | `.github/workflows/ci.yml`, and the runs for `a8f14c6` |
| The new app reads no environment variable; `grep -rn "import.meta.env" src` finds only `BASE_URL` | Repository |
| The **old** app has a serverless function `api/analyze.js` that reads `process.env.GEMINI_API_KEY` and calls `generativelanguage.googleapis.com` | `git grep` in `d921d1e` — the variable *name* only; no value is written down anywhere in this plan |
| Instant Rollback behaviour and limits | Vercel docs, <https://vercel.com/docs/instant-rollback> (last updated 2026-07-07) |

**Things you must confirm in the Vercel dashboard** — none of them is visible
from this repository, and this plan does not assume their values:

- the **plan tier** (Hobby vs Pro/Enterprise) — it decides how far back Instant
  Rollback can go (see §4);
- the exact **deployment URL and ID of the current production deployment** (the
  old analyzer) — record it, it is the rollback target;
- the project's **framework preset, build command, output directory, root
  directory and Node version**;
- the **environment variables**, in particular `GEMINI_API_KEY` and which
  environments it is scoped to;
- the **domains** on the project, including whether `cvscope.vercel.app` is the
  only one or a custom domain is attached too.

## 0. What this release changes for users

Production **stops being the old CV SCOPE analyzer and becomes this resume
generator**, on the same project and the same domain. That is a product
replacement, not a redesign:

- the old landing page and its “Analyze Your Resume” flow go away;
- the old build's serverless route `/api/analyze` goes away with it — the new app
  is a static bundle with no server code;
- the old app's AI features disappear by design; there is no path in the new app
  that calls Gemini;
- the old analyzer stored no resumes (its only `localStorage` use is `theme`),
  so nothing server-side or in-browser is lost by the switch;
- the Vercel project itself is unchanged, so the old production deployment stays
  in the deployment list and remains the rollback target (§4).

## 1. Before merging: confirm the ground you are standing on

### 1.1 Check the Vercel project settings

In Vercel → project `cvmaster` → *Settings*, write down and confirm:

- **General**: framework preset **Vite**, root directory (repository root),
  Node version **22**, production branch **`main`**;
- **Build & Development**: install command (Vercel's default, or `npm ci` if it
  was pinned), build command `npm run build`, output directory `dist`;
- **Environment Variables**: list the *names* and scopes only. `GEMINI_API_KEY`
  should be the only secret the old app needed; the new app needs none. Do not
  copy any value into an issue, a PR comment or a chat;
- **Domains**: confirm `cvscope.vercel.app` and whether anything else is attached;
- **Plan**: note Hobby or Pro/Enterprise for §4.

If any of these differ from the list above, fix the settings *before* merging, not
after.

### 1.2 Record the current production deployment

Before merging, copy from the dashboard's **Production** tile (and screenshot it):

- the deployment URL (the long `*.vercel.app` URL, not the domain alias);
- its commit SHA — expected to be **`d921d1e`**, the old analyzer;
- the date it was created.

This is the exact thing §4 rolls back to. Without it, a rollback is guesswork.

### 1.3 Propose (do not create) a backup tag for the old commit

A tag is not needed by Vercel — the deployment list keeps the old build — but it
gives the repository a stable, human-readable name for the pre-release state, and
it survives any later history tidy-up. **Proposed, not created:**

```bash
# Annotated tag on the old analyzer, pointing at the last commit of the old app.
git tag -a old-analyzer-before-relaunch d921d1e \
  -m "The CV SCOPE analyzer as it was live before the resume-generator release"
git push origin old-analyzer-before-relaunch
```

Create it only if you want it, and only **before** merging. Nothing in this
document runs those commands.

### 1.4 Review the pull request and its checks

1. Read PR #1's diff.
2. Confirm CI is green **by job**, not just by run:

   ```bash
   gh pr checks 1
   gh run list --branch arena/f5d0b402-resume-analyzer --limit 5
   ```

3. Walk the preview deployment (`https://cvmaster-git-arena-f5d0b402-resume-f44162-ijaz-ahmad-s-projects.vercel.app`
   for this branch) and **require** all of the following — these are the checks
   CI cannot do:

   - **Browser**: sample resume renders; each of the three templates renders;
     **Download PDF** and **Download DOCX** both produce files that open; a draft
     survives a reload; the privacy note is visible.
   - **DOCX in a real word processor**: open the downloaded file in Word, Google
     Docs or LibreOffice and confirm no repair prompt. (Automated tests only
     prove the XML is well-formed; see the README.)
   - **Phone**: load the preview on a real iOS and a real Android device —
     one pane at a time, tabs work, downloads work. Playwright's Pixel 7 project
     is a desktop Chromium at phone width, not a phone.
   - **Accessibility**: a screen-reader pass (NVDA + Firefox, VoiceOver + Safari),
     200% and 400% zoom, forced-colours mode, and a keyboard-only run through
     adding and deleting an entry, plus the clear/restore confirmations.
   - **Headers** (if the preview is reachable from a terminal):

     ```bash
     curl -sI https://<preview-host>/ | grep -i cache-control                      # must-revalidate
     curl -sI https://<preview-host>/assets/<hashed>.js | grep -i cache-control    # immutable
     curl -sI https://<preview-host>/typst/typst_ts_web_compiler_bg.wasm | grep -i cache-control  # must-revalidate
     ```

   If any of these fails, fix it and re-run CI; do not merge on a promise.

## 2. Release to production (merge commit, not squash)

1. Merge PR #1 with a **merge commit**. A squash merge collapses the branch into
   one new commit and a rebase replays the commits with no merge commit at all;
   with either of them the `git revert -m 1` command in §4 has nothing to point
   at. A merge commit is what makes the code go back in one step.

   ```bash
   gh pr merge 1 --merge
   ```

   (Do not use `--squash` or `--rebase` for this release.)

2. Note the merge commit's SHA. Record it with the deployment:

   ```bash
   gh pr view 1 --json mergeCommit --jq .mergeCommit.oid
   git log --oneline -1 main
   ```

3. Wait for the push-to-`main` CI run and for the production deployment:

   ```bash
   gh run list --branch main --limit 3
   ```

4. Record the new production deployment's URL and SHA from the dashboard tile
   (`Production`) *before* looking at the site, so §4 has both targets.

## 3. Verify production

1. `curl -sI https://cvscope.vercel.app/` → `200` and `Cache-Control:
   public, max-age=0, must-revalidate`. The title should now be the new app, not
   “CV SCOPE”.
2. Repeat the §1.4 browser, DOCX, phone and accessibility checks **against the
   production domain**, not the preview.
3. In DevTools → Network, confirm every request is same-origin (`/assets/`,
   `/typst/`, `/fonts/`) and that typing produces no request at all.
4. Confirm the hashed asset names changed from the old app's build (they must, or
   the new HTML is being served against old files).
5. Confirm `/api/analyze` is gone (`curl -s -o /dev/null -w "%{http_code}"
   https://cvscope.vercel.app/api/analyze` → 404 or 405, not a 200 from the old
   function).

## 4. Roll back

### 4.1 Fastest: Vercel Instant Rollback — and what it does to later deploys

Per the Vercel docs (<https://vercel.com/docs/instant-rollback>):

- **Eligibility.** Deployments that were previously aliased to a production
  domain can be rolled back to. Hobby plans can roll back to the **immediately
  previous** production deployment; Pro and Enterprise can pick from the whole
  list of eligible deployments. This release only ever needs the immediately
  previous deployment — the old analyzer — so **the rollback is available on any
  plan**, provided the old deployment is still in the list (it is the one serving
  production today).
- **After a rollback, Vercel turns off auto-assignment of production domains.**
  This is the detail that bites: later pushes to `main` **will not go live
  automatically** while the project is in a rolled-back state. To leave that
  state, promote a deployment — dashboard → *Production* tile → **Manage** →
  choose the deployment → **Confirm**, or `vercel promote <deployment-id-or-url>`.
  Promotion re-enables auto-assignment.
- **Environment variables are not changed by a rollback.** In the docs' words,
  Vercel “won't update environment variables if you change them in the project
  settings and will roll back to a previous build” — the rolled-back build runs
  against the project's current variables.
- Only **one** rollback or promotion runs at a time (a second request gets `409
  Conflict`; a job older than 3 minutes is treated as stale). Check
  `rollbackInfo=true` → `lastAliasRequest.jobStatus` if automating.
- **Custom aliases** are only carried over if the target deployment had them.
- The rolled-back deployment stays in the list and can be re-promoted later.

So the rollback *procedure* is: Production tile → **Instant Rollback** → pick the
old analyzer deployment recorded in §1.2 → **Confirm**. Then, immediately:

1. `curl -sI https://cvscope.vercel.app/` and check the title is the old app
   again.
2. **Write down that auto-assignment is now off**, and note it in PR #1 so nobody
   assumes the next push deployed.
3. Tell users (if there is any channel) that drafts are not lost — see §6.

### 4.2 Alternative: revert the merge in Git

Use this when the site must stay on the new code but the release has to come out
of `main` — or as the long-term fix after 4.1.

```bash
git switch main && git pull
git revert -m 1 <merge-commit-sha>     # -m 1 keeps main's side of the merge
git push origin main
```

This is why §2 insists on a merge commit: `-m 1` names the parent to keep, which
only exists on a merge commit. On a squash merge this command has nothing to work
with.

Two things to remember:

- after a §4.1 rollback, this push will build a deployment that is **not**
  automatically assigned to production; promote it (Manage / `vercel promote`) if
  that is what you want live;
- a `git revert` revert commit is a normal commit, so CI and Vercel run it like
  any other — check both before concluding the rollback worked.

### 4.3 Getting the reverted release back

When the cause is fixed and the new app should be live again:

**Through Vercel** (seconds, no rebuild): *Production* tile → **Manage** (or
`vercel promote <deployment-url-of-the-release>`) → pick the deployment that was
production after §2 → **Confirm**. This also re-enables auto-assignment of
production domains.

**Through Git** (keeps history honest): revert the revert, or merge the branch
again.

```bash
git switch main && git pull
git revert <revert-commit-sha>         # the revert commit created in §4.2
git push origin main
```

or, if no revert commit exists and the branch is still intact:

```bash
gh pr merge 1 --merge                  # only if PR #1 is still open
```

After either route: confirm the production tile points at the release, confirm
auto-assignment is back on (push a trivial commit or check the tile's state),
re-run §3, and note the outcome in PR #1 with both SHAs (release and revert).

### 4.4 If the cause is configuration

A bad `vercel.json` or build setting is fixed by reverting that one file or
setting and letting a new deployment go out — do not roll the whole app back for
it. Remember that a rollback disables auto-assignment, so a config-only fix
delivered by a push may need a promotion to reach production.

## 5. After the release: review the old `GEMINI_API_KEY`

**Never print the value**, and never paste it into PR #1, an issue, a chat or a
commit. This section only ever refers to the variable *name*.

The old analyzer's `api/analyze.js` reads `process.env.GEMINI_API_KEY` and calls
Google's Generative Language API. The new app has no server code and reads no
environment variable at all, so after this release the key is **unused by the
deployed code — but still live**: it keeps its quotas, and it keeps working for
anyone who has it.

Post-release review, in this order:

1. **Wait for stability.** Agree a window (e.g. 7 days) with no rollback, and let
   it pass. Only then touch the key.
2. **Inventory before deleting.** In Vercel → *Settings* → *Environment
   Variables*, note which environments `GEMINI_API_KEY` is scoped to. Then check
   outside Vercel: Google AI Studio / Google Cloud console for the key's
   last-used date and quota, local `.env` files on your machine, and any other
   project or CI secret that might use the same key.
3. **Confirm with the owner** that nothing else needs it (the instruction that
   started this section: do not remove or revoke until the release is stable and
   that is confirmed).
4. **Then rotate or delete.** Prefer *rotate-then-delete*: create a new key only
   if something still needs one, then delete the old key in the Google console
   and remove the Vercel variable. Record the date and the decision in PR #1
   without any value.
5. **Nothing else in the repository reads it.** `/api/analyze.js` is gone from
   `main` after the merge, so the key has no consumer left in this project.

**Effect of the key on rollback.** A rollback restores the old build, which
includes `api/analyze.js`. Because Vercel does not change environment variables
during a rollback, that function finds `GEMINI_API_KEY` and works — **unless you
already deleted or revoked it**, in which case a rolled-back old analyzer has
broken AI features. That is exactly why step 1 exists: revoke only after the
rollback window has closed. Deleting the key can never break the *new* app, which
reads no environment variables, so it cannot itself force a rollback.

## 6. What a rollback means for drafts saved by the new app

This is the first release, so the rollback target is the **old analyzer**, and the
two apps keep their data in different places. From the source in `d921d1e`, the
old app's only `localStorage` key is `theme` — nothing in it reads a resume
draft, and it has no accounts or server-side storage.

The new app stores its draft under `localStorage["resume-generator/draft"]`
(`format: 1`, including the chosen template and custom sections) plus JSON
backups the user downloads as files.

Consequences of rolling back to the old analyzer:

- **Drafts are not deleted.** A Vercel rollback changes which build is served; it
  touches no browser. The `resume-generator/draft` entry stays exactly where it
  is on each device.
- **Drafts are not visible either.** The old build has no code that reads that
  key, so the user's resume simply does not appear. Drafts reappear when the new
  build is live again (§4.3).
- **No compatibility is claimed.** No test proves the old build can read the new
  app's draft or its JSON backup — none can, because the old code has been
  removed from `main` — and nothing in this plan asserts it. Treat a rollback as
  "the new app's data is parked, not migrated".
- **Users should keep what they need.** Before a rollback, ask anyone who relies
  on a draft to use **Download JSON backup** (or download the PDF/DOCX) and keep
  the file. After the rollback, the browser copy is the only other copy, and it
  is only readable by the new build.
- **Do not clear site data** during a rollback window; that is the one action that
  would destroy drafts that would otherwise come back.

## What this plan could not verify

- **Plan tier**, deployment IDs and URLs, the environment-variable list, and the
  domain list: visible only in the Vercel dashboard. §1.1–1.2 exists because of
  this.
- **Header behaviour on the deployed hosts.** `vercel.json` is the only header
  configuration in the repository and the deployment that carried it succeeded,
  but actual `Cache-Control` values were not observed on a live response from the
  environment this plan was written in.
- **The old deployment still being in the list.** It is serving production today,
  which per the docs makes it eligible, but the list itself is dashboard-only.
- **`GEMINI_API_KEY`'s current state** (exists, scopes, last use). Only its
  *name* was read from `d921d1e`; no value was printed and none is stored here.
- **A real screen reader, a real phone, and Word opening the DOCX.** §1.4 makes
  them a release gate precisely because they cannot be automated here.
