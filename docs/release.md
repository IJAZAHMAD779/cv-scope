# Release and rollback plan

Written in phase 5. **Nothing in this document has been executed**: no merge, no
production deployment and no change to `main` was made. It is the checklist for
whoever ships this, in the order the steps have to happen.

Facts this plan relies on, as visible from the repository on 2026-11-27:

- default branch `main`; the only open pull request is **#1**;
- the repository homepage is `https://cvscope.vercel.app`, which is the Vercel
  production domain;
- GitHub environments `Preview` (created 2026-11-27) and `Production` (created
  2026-08-02) exist, both with **no protection rules** and no deployment branch
  policy, so merging to `main` is enough to deploy;
- `.github/workflows/ci.yml` runs on pull requests, on pushes to `main` and by
  hand; there are two jobs, `Types, build and unit tests` and `Playwright`;
- there is **no** `.env` and no `.env.example` in the repository, and the app
  reads no environment variable: `grep -rn "import.meta.env" src` finds a single
  use, `BASE_URL`, which Vite defines itself. Vercel therefore needs no
  environment variables of its own.

## 1. Before release: review pull request #1

1. Open <https://github.com/IJAZAHMAD779/Resume-Analyzer/pull/1> and read the
   diff. Nothing in phase 5 was pushed to `main`, so this is the first time the
   phase-4 and phase-5 work reaches review.
2. Confirm the checks on the pull request's latest commit are green **by job**,
   not just by run: `Types, build and unit tests` and `Playwright`.

   ```bash
   gh pr checks 1
   gh run list --branch arena/f5d0b402-resume-analyzer --limit 5
   ```

3. Open the Vercel preview URL from the `Vercel – cvmaster` check run and walk
   through it: the sample resume renders, each of the three templates renders,
   **Download PDF** and **Download DOCX** both produce files, a draft survives a
   reload, and the privacy note at the bottom of the editor is visible.
4. Check the cache headers the preview actually serves (the repository's
   `vercel.json` is the only header configuration):

   ```bash
   curl -sI https://<preview-host>/ | grep -i cache-control          # must-revalidate
   curl -sI https://<preview-host>/assets/<hashed>.js | grep -i cache-control  # immutable
   curl -sI https://<preview-host>/typst/typst_ts_web_compiler_bg.wasm | grep -i cache-control  # must-revalidate
   ```

   If the preview host answers `no-cache` for `/assets/…`, `vercel.json` is not
   being applied and the release should stop here.
5. Read the two to three riskiest diffs: `vercel.json`, `.github/workflows/ci.yml`
   and `package.json`.

## 2. Release to production

1. Merge pull request #1 (merge commit or squash — the repository has no rule
   either way).

   ```bash
   gh pr merge 1 --squash
   ```

2. Wait for the push-to-`main` CI run to finish, and for the Vercel production
   deployment that the merge triggers:

   ```bash
   gh run list --branch main --limit 3
   ```

3. Record the deployment's commit SHA and its Vercel deployment URL before
   looking at the site, so a rollback has a target.

## 3. Verify production

1. `curl -sI https://cvscope.vercel.app/` → `200`, `Cache-Control:
   public, max-age=0, must-revalidate`.
2. Load the site in a browser and repeat the preview walk-through: sample data
   badge, three templates, PDF, DOCX, reload keeps the draft, privacy note.
3. In DevTools → Network, confirm every request is same-origin (`/assets/`,
   `/typst/`, `/fonts/`) and that typing produces no request at all. This is what
   `tests/e2e/production.spec.ts` asserts in CI; the manual check is for the
   deployed host, which CI cannot reach.
4. Confirm the hashed asset names changed from the previous release (they must,
   or the new HTML is being served against old files).

## 4. Roll back

Two ways, fastest first.

**Promote the previous deployment (seconds, no rebuild).** In the Vercel
dashboard → project `cvmaster` → *Deployments* → pick the last deployment that
was green before this release → *⋯* → **Promote to Production**. Vercel serves
that build immediately; the Git history is untouched. Use this when production is
broken and the cause is not yet understood.

**Revert the merge (keeps history honest, slower).**

```bash
git switch main && git pull
git revert -m 1 <merge-commit-sha>
git push origin main
```

That triggers CI and a fresh production deployment of the reverted tree.

After either rollback:

1. Confirm the site serves the older build (`curl -sI` and the asset hashes in
   the HTML).
2. Confirm drafts still load. Draft storage is versioned and forgiving
   (`resume-generator/draft`, `format: 1`), so an older build reads a newer draft
   without losing fields it does not know — but a field added *after* the older
   build will not be shown until the newer build is back.
3. Note the rollback in pull request #1 so the next release starts from the
   known-good SHA.

If the cause is a bad `vercel.json`, the fastest fix is a one-line revert of that
file rather than a full code rollback.

## What is *not* covered here

- Vercel project settings themselves (framework preset, root directory, Node
  version, environment variables, custom domain) are not visible from the
  repository, and this plan does not assume their values. Check them in the Vercel
  dashboard once before the first release.
- GitHub environment protection rules: `Production` and `Preview` currently have
  none. If a second reviewer should be required before production, add a required
  reviewer to `Production` first.
- The sandbox this plan was written in could not reach `*.vercel.app`
  (only GitHub, npm and PyPI are reachable), so every Vercel-side step above is
  written from the repository and from Vercel's documented behaviour, not from a
  live click-through.
