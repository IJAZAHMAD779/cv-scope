# Release and rollback plan

Written for the first release of the new resume generator, on a **Vercel Hobby**
account. **Nothing in this document has been executed**: no merge, no tag, no
production deployment, no Vercel change, no change to `main` and no edit to pull
request #1. It is the checklist for whoever ships this, in the order the steps
have to happen.

Where this plan depends on Vercel behaviour it cites the official docs and says
which version of the page it read. Anything that could not be checked from this
repository or from those docs is marked **unverified** rather than assumed, and
collected in the last section.

## Facts this plan relies on

Verified on 2026-11-27/28, and each one says how:

| Fact | How it was checked |
|---|---|
| Default branch is `main`; the only open pull request is **#1** | `gh pr list`, `gh api repos/…` |
| The Vercel plan is **Hobby** | Stated by the project owner. Hobby decides how far back a rollback can reach (§4.1); the retention default is in the table below |
| Production domain is **`https://cvscope.vercel.app`** and it currently serves the **old analyzer** (title “CV SCOPE — AI-Powered Resume Analyzer”) | The repository homepage field, and fetching the domain: it returns the old app's marketing page, not this one |
| The old analyzer's last commit on `main` is **`d921d1e`** (2026-09-24) | `git log main` |
| GitHub environments `Preview` and `Production` exist, with **no protection rules** | `gh api repos/…/environments` |
| CI runs on pull requests, pushes to `main` and by hand; jobs are `Types, build and unit tests` and `Playwright` | `.github/workflows/ci.yml`, and the runs for `a8f14c6` and `0fc4eeb` |
| The new app reads no environment variable; `grep -rn "import.meta.env" src` finds only `BASE_URL` | Repository |
| The new app has **no server code**: `git ls-tree -r HEAD` has no `api/` directory, and `vercel.json` contains only `headers` — no `functions`, `rewrites` or `routes` | Repository |
| The new app has **no client-side router** (one screen, no routes), so it needs no SPA fallback rewrite | `grep -rn "BrowserRouter\|HashRouter\|history.pushState" src` finds none |
| The **old** app has a serverless function `api/analyze.js` that reads `process.env.GEMINI_API_KEY` and calls `generativelanguage.googleapis.com` | `git grep` in `d921d1e` — the variable *name* only; no value is written down anywhere in this plan |
| That function answers **every non-POST request with `405`** (`if (req.method !== 'POST') return res.status(405)…`), and a POST with no `resumeText` with `400`, or `500` if the key is missing | `git show d921d1e:api/analyze.js` (lines 368–381). This is why §3.6 must not treat a 405 as proof the function is gone |
| On Hobby, Instant Rollback reaches **only the immediately previous production deployment**; there is no “Choose another deployment” button | Vercel docs, <https://vercel.com/docs/instant-rollback> (§ *Who can roll back deployments*, last updated 2026-07-07) |
| A rollback **turns off auto-assignment of production domains**, so later pushes to `main` do not go live until a deployment is promoted; promoting re-enables it | Same page, § *Undo a rollback* |
| Default deployment retention is **30 days** for production (and every other state) on Hobby; exceptions keep the **last 3** deployments created and the **last 3** production deployments that are Ready, plus any deployment that currently holds a production alias. After the alias moves, the deployment is re-evaluated, and that re-evaluation can take **up to 30 days** | Vercel docs, <https://vercel.com/docs/deployment-retention> (last updated 2026-09-16) |
| A production deployment that was never auto-assigned a domain is **Staged** and can be promoted; a deployment already promoted in the past **cannot** be promoted again — the docs say to roll back to it instead | Vercel docs, <https://vercel.com/docs/deployments/promoting-a-deployment> (last updated 2026-06-26) |
| Preview deployments on this project are **protected by Vercel Authentication**: an anonymous request is redirected to `vercel.com/login` | Requesting the branch preview URL; the response redirects to the Vercel login page |

**Things you must confirm in the Vercel dashboard** — none of them is visible
from this repository, and this plan does not assume their values:

- the exact **deployment URL and ID of the current production deployment** (the
  old analyzer) — record it, it is the rollback target;
- the project's **Deployment Retention Policy** (default 30 days unless it was
  changed), and whether the old deployment is still in the list;
- the project's **framework preset, build command, output directory, root
  directory and Node version**, and that **auto-assignment of production
  domains is on**;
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
- the Vercel project itself is unchanged, but **the old production deployment is
  not kept forever** and is not automatically the rollback target after later
  releases: on Hobby the rollback target is always the *immediately previous*
  production deployment (§4.1), and the deployment list is subject to the 30-day
  retention policy (§1.2). The durable way back to the old analyzer is therefore
  the Git revert in §4.2, not the deployment list.

## 1. Before merging: confirm the ground you are standing on

### 1.1 Check the Vercel project settings

In Vercel → project `cvmaster` → *Settings*, write down and confirm:

- **General**: framework preset **Vite**, root directory (repository root),
  Node version **22**, production branch **`main`**;
- **Build & Development**: install command (Vercel's default, or `npm ci` if it
  was pinned), build command `npm run build`, output directory `dist`;
- **Build and Deployment → Deployment Retention Policy**: note the current
  policy. If it is the 30-day default, keep it in mind for §4 — it decides how
  long the old analyzer deployment survives after the alias moves;
- **Environments → Production → Branch Tracking**: confirm **auto-assignment of
  production domains is on**, so the merge does go live;
- **Environment Variables**: list the *names* and scopes only. `GEMINI_API_KEY`
  should be the only secret the old app needed; the new app needs none. Do not
  copy any value into an issue, a PR comment or a chat;
- **Domains**: confirm `cvscope.vercel.app` and whether anything else is attached;
- **Deployment Protection**: preview deployments are protected by Vercel
  Authentication (see the facts table). Leave it on — the browser checks below
  are done while signed in, and only the production domain is public.

If any of these differ from the list above, fix the settings *before* merging, not
after.

### 1.2 Record the current production deployment

Before merging, copy from the dashboard's **Production** tile (and screenshot it):

- that the tile's current production deployment is the **old analyzer** — the
  release is not live yet;
- its deployment URL (the long `*.vercel.app` URL, not the domain alias), its ID,
  and the date it was created;
- its commit SHA — expected to be **`d921d1e`**.

That deployment is the target §4.1 rolls back to, **while it is still the
immediately previous production deployment**. The date matters: with the 30-day
default retention, a deployment created in September is already older than the
policy, and is being kept now only because it holds the production alias (and as
one of the last three production deployments). Once the alias moves to the
release, Vercel re-evaluates it and may delete it; the docs allow that
re-evaluation to take up to 30 days. **Do not plan on it being there.**

Also note its current accessibility: don't open the old deployment URL in a tab
and bookmark it as “the backup” — a deleted deployment answers `410` during its
recovery period and is gone after it. The backup is the Git tag in §1.3.

### 1.3 Propose (do not create) a backup tag for the old commit

A tag is not needed by Vercel, but it is the only *durable* reference to the old
state: deployments expire, Git tags do not, and §4.2 rebuilds the old app from
this commit when no deployment is left to roll back to. **Proposed, not
created:**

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
   for this branch) **while signed in to Vercel**, and **require** all of the
   following — these are the checks CI cannot do:

   - **Browser**: sample resume renders; each of the three templates renders;
     **Download PDF** and **Download DOCX** both produce files that open; a draft
     survives a reload; the privacy note is visible.
   - **DOCX in a real word processor**: open the downloaded file in Word, Google
     Docs or LibreOffice and confirm no repair prompt. (Automated tests only
     prove the XML is well-formed; see the README.)
   - **Phone**: load the preview on a real iOS and a real Android device — you
     will need to be signed in there too. One pane at a time, tabs work,
     downloads work. Playwright's Pixel 7 project is a desktop Chromium at phone
     width, not a phone.
   - **Accessibility**: a screen-reader pass (NVDA + Firefox, VoiceOver + Safari),
     200% and 400% zoom, forced-colours mode, and a keyboard-only run through
     adding and deleting an entry, plus the clear/restore confirmations.

   The `Cache-Control` header checks are **not** done here: the preview redirects
   anonymous requests to a Vercel login because of deployment protection, so a
   `curl` from a terminal is not a fair test of it. The header check belongs in
   §3.3, against the public production domain.

   If any of these fails, fix it and re-run CI; do not merge on a promise.

## 2. Release to production (merge commit, not squash)

1. Merge PR #1 with a **merge commit**. A squash merge collapses the branch into
   one new commit and a rebase replays the commits with no merge commit at all;
   with either of them the `git revert -m 1` command in §4.2 has nothing to point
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

4. Record the new production deployment's URL, ID and SHA from the dashboard
   tile (`Production`) *before* looking at the site, so §4 has both targets.

**The Hobby rollback clock starts here.** From this merge until another
production deployment replaces it, the old analyzer is the *immediately previous*
production deployment, and §4.1 can reach it. A later production deployment —
another merge, a revert, a hotfix — moves the target, and there is no way on
Hobby to reach past it. Plan the next production deployment with that in mind.

## 3. Verify production

The production domain is public, so all of these run without signing in.

1. `curl -sI https://cvscope.vercel.app/` → `200` and `Cache-Control:
   public, max-age=0, must-revalidate`. Then the title:

   ```bash
   curl -s https://cvscope.vercel.app/ | grep -i '<title>'
   ```

   It should be the new app's title, not “CV SCOPE”.
2. Repeat the §1.4 browser, DOCX, phone and accessibility checks **against the
   production domain**, not the preview.
3. Headers:

   ```bash
   curl -sI https://cvscope.vercel.app/ | grep -i cache-control                     # must-revalidate
   curl -sI https://cvscope.vercel.app/assets/<hashed>.js | grep -i cache-control   # immutable
   curl -sI https://cvscope.vercel.app/typst/typst_ts_web_compiler_bg.wasm | grep -i cache-control  # must-revalidate
   ```

4. In DevTools → Network, confirm every request is same-origin (`/assets/`,
   `/typst/`, `/fonts/`) and that typing produces no request at all.
5. Confirm the hashed asset names changed from the old app's build (they must, or
   the new HTML is being served against old files).
6. **Confirm `/api/analyze` is gone.** This is the check that is easy to get
   wrong, because the old function answers `GET` with **`405`, not `200`**, so a
   405 is evidence the old function is *still there*.

   `vercel.json` on this branch has no `functions`, no `rewrites` and no `routes`,
   and the repository has no `api/` directory, so the new deployment has no
   function to route to and Vercel's static handling answers the path itself:
   **`404` with Vercel's `NOT_FOUND` body** (docs:
   <https://vercel.com/docs/errors/not_found>).

   ```bash
   # Expect 404 NOT_FOUND. A 405, or JSON from the old handler, is a failure.
   curl -s -o /tmp/api-get.txt -w "%{http_code}\n" https://cvscope.vercel.app/api/analyze
   head -c 300 /tmp/api-get.txt; echo

   # The decisive check: the old handler answers POST with 400 (no resumeText)
   # or 500 (no key), never 404. Send no real resume text.
   curl -s -o /tmp/api-post.txt -w "%{http_code}\n" -X POST \
     -H 'content-type: application/json' -d '{"resumeText":""}' \
     https://cvscope.vercel.app/api/analyze
   head -c 300 /tmp/api-post.txt; echo
   ```

   Reading the result:

   - **`404` + `NOT_FOUND` body, for both GET and POST** → the old function is not
     deployed. This is the pass condition.
   - **`405` on GET, or `400`/`500` with `{"error":…}` on POST** → the old
     function is still serving. The release did not replace it. Investigate
     before going further; this is the state a rollback is supposed to produce,
     not the release.
   - **`200` with the app's HTML** → the new app answered, but something is
     rewriting the path; do not call the function gone on that basis — confirm
     with step 7.

   Do not test with the old app's full payload and do not send a real resume.

7. **Second way to confirm no old function is deployed** — the deployment's own
   build output, which does not depend on routing at all:

   - Dashboard → project → *Deployments* → the production deployment →
     **Functions** (or *Build Output*): a static Vite build has **no functions**.
     A function listed there, whatever `/api/analyze` returns, means the old
     build is being served.
   - In the repository, confirm the release cannot produce one:

     ```bash
     git ls-tree -r --name-only origin/main | grep -E '^api/' || echo "no api/ directory"
     python3 -c "import json;print(sorted(json.load(open('vercel.json'))))"   # ['headers']
     ```

   The dashboard step is the one that inspects the deployed artifact; the
   repository steps only prove the source cannot build a function. The dashboard
   label wording is not reproduced from a live session here (**unverified**), so
   look for the Functions/build-output view by whatever name the UI shows.

8. Record the outcome (status codes from step 6, deployment and merge SHAs from
   §2) in PR #1.

## 4. Roll back

### 4.0 Which route is available

| Situation | What is available |
|---|---|
| Between the release and the next production deployment | **Instant Rollback** to the old analyzer — it is the immediately previous production deployment (§4.1) |
| After any later production deployment | **No Instant Rollback to the old analyzer on Hobby.** Revert in Git (§4.2) |
| The old deployment answers `410` or is missing from the list | **Instant Rollback is not available.** Revert in Git (§4.2) |

Git revert is the only route that does not depend on Vercel's deployment list,
and it is the only one that works once the release is no longer the current
production deployment. Treat §4.1 as the fast option in the first hours and
§4.2 as the real recovery.

### 4.1 Fastest, in the first window only: Vercel Instant Rollback

Per the Vercel docs (<https://vercel.com/docs/instant-rollback>, last updated
2026-07-07):

- **Hobby reaches exactly one deployment back.** The dialog offers the current
  and the immediately previous production deployment, with no *Choose another
  deployment* button (that button is Pro/Enterprise only). So the rollback works
  only while the release is the production deployment and the old analyzer is the
  one before it. **After any later production deployment — a fix, a revert, a
  re-release — the previous deployment is that later one, not the old analyzer.**
  There is no way on Hobby to skip past it.
- **Eligibility.** Only deployments that previously held a production alias can
  be rolled back to. Deployments that never served production (most previews, a
  redeploy that was never assigned a domain) are not eligible.
- **Retention is the other limit.** The 30-day default on Hobby and the “last 3”
  exceptions in the facts table mean the old deployment may be deleted while it
  is no longer aliased. A deleted deployment answers `410` while it is in the
  recovery period, and can be restored from *Settings → Security → Recently
  Deleted Deployments* — but whether a restored deployment is then eligible for
  Instant Rollback was **not verified**, so do not count on it. If the old
  deployment is missing or `410`, go to §4.2.
- **After a rollback, Vercel turns off auto-assignment of production domains.**
  Later pushes to `main` **will not go live automatically**; they build
  production deployments in the **Staged** state. To leave the rolled-back state,
  promote a deployment — dashboard → *Production* tile → **Manage** → choose the
  deployment → **Confirm**, or `vercel promote <deployment-id-or-url>`.
  Promotion re-enables auto-assignment.
- **Environment variables are not changed by a rollback.** In the docs' words,
  Vercel “won't update environment variables if you change them in the project
  settings and will roll back to a previous build” — the rolled-back build runs
  against the project's current variables.
- Only **one** rollback or promotion runs at a time (a second request gets `409
  Conflict`; a job older than 3 minutes is treated as stale). Check
  `rollbackInfo=true` → `lastAliasRequest.jobStatus` if automating.
- **Custom aliases** are only carried over if the target deployment had them.
- The rolled-back deployment stays in the list and, per the docs, “can be
  accessed and re-reverted whenever you want”.

So the procedure is: Production tile → **Instant Rollback** → the old analyzer
deployment recorded in §1.2 → **Confirm**. Then, immediately:

1. `curl -s https://cvscope.vercel.app/ | grep -i '<title>'` → the old app's
   title again, and `curl -s -o /dev/null -w "%{http_code}\n"
   https://cvscope.vercel.app/api/analyze` → **`405`** — the old function is
   back, which is the opposite of §3.6 and confirms the rollback.
2. **Write down that auto-assignment is now off**, and note it in PR #1 so nobody
   assumes the next push deployed.
3. Start §4.2 or §4.3 for the actual fix — the rollback only moves traffic, it
   does not change `main`, so the next production deployment will still contain
   the release until the history is corrected.
4. Tell users (if there is any channel) that drafts are not lost — see §6.

### 4.2 The durable route: revert the release merge in Git

This is the route that works after the first window has closed, and the one to
use when `main` must stop carrying the release. It rebuilds from source, so it
does not depend on any deployment surviving.

Revert **everything that landed after the release first, newest first**, then the
merge itself. Reverting the merge on its own leaves later commits in place: they
were written against the release, so they may no longer make sense without it,
and the revert will often conflict. Undo them first, in reverse order:

```bash
git switch main && git pull

# 1. What landed after the release? (newest first)
git log --oneline <merge-sha>..HEAD

# 2. Undo those, newest first. Repeat for each one that depends on the release.
#    If one of them is itself a merge commit, give that revert -m 1 as well.
git revert --no-edit <later-sha>

# 3. Finally undo the release merge; -m 1 keeps main's side of the merge.
git revert -m 1 --no-edit <merge-sha>

git push origin main
```

Notes:

- **Merge commits among the later commits** need `-m 1` too, exactly like the
  release merge. `git log --merges <merge-sha>..HEAD` lists them.
- **Conflicts.** If a later commit edited files the release introduced, the merge
  revert can conflict. Resolve by taking the pre-release side of those paths
  (`git checkout <merge-sha>^1 -- <path>`), `git add` them, and let
  `git revert --continue` finish. This is ordinary Git, not a Vercel behaviour.
- **Never `git reset`/force-push `main`** to get here. Reverts keep the history
  that §4.3 needs to undo the undo.
- **If `main` is protected**, do the same reverts on a branch and merge that pull
  request with a merge commit; the resulting tree is the same.
- **A revert restores the old *source*, including `api/analyze.js`.** The
  rebuilt deployment therefore contains a function again and will use
  `GEMINI_API_KEY` if it exists — see §5.
- **If auto-assignment is off** (because §4.1 ran), this push builds a
  **Staged** production deployment and does not go live. Promote it: *Production*
  tile → **Manage** → that deployment → **Confirm**, or `vercel promote`. If
  §4.1 did not run, the push goes live on its own.
- Wait for CI and Vercel on the revert commit, promote it if it arrived Staged,
  then re-run §3 against production.

### 4.3 Getting the release back

The release comes back by **undoing the reverts** that §4.2 created, newest
applied first, and adding any fix as its own commit. A branch created from the
release merge is **not** a way to restore it: that merge commit is already an
ancestor of `main`, so merging it (or merging the branch that contains it) is
reported as “Already up to date” and restores nothing.

Order matters. Undo the *merge* revert first, while the later reverts are still
in place, so the release files exist again; then undo the later reverts, whose
changes land on top of the restored release. Doing it the other way round tries
to restore changes to files the merge revert deleted, and ends in
`CONFLICT (modify/delete)`.

#### Option A: revert the reverts directly on `main`

```bash
git switch main && git pull
git log --oneline <merge-sha>..HEAD     # the rollback's reverts, newest first

git revert --no-edit <revert-of-merge-sha>        # undo the merge revert first
git revert --no-edit <revert-of-later-sha-2>      # then the later ones,
git revert --no-edit <revert-of-later-sha-1>      # newest applied first

$EDITOR src/...                                   # the fix, as its own commit
git add -A
git commit -m "Fix the bug that caused the rollback"

git push origin main
```

#### Option B: a new pull request

PR #1 cannot be used again: merging it closes it, GitHub will not merge a merged
pull request twice, and its branch may already be deleted. Open a fresh PR from
a branch cut from the **current** `main` — the one that already contains the
rollback — and put the restoration commits there:

```bash
git fetch origin
git switch -c restore-release origin/main      # current main, rollback included
```

List the reverts the rollback left behind. This is your to-do list, and
`git log` prints it newest-first, which is exactly the order to undo it:

```bash
git log --oneline <merge-sha>..origin/main
```

Undo each one, newest applied first, with a normal `git revert` (these are
ordinary commits, so no `-m`):

```bash
git revert --no-edit <revert-of-merge-sha>        # the revert of the release merge
git revert --no-edit <revert-of-later-sha-2>      # then each later revert,
git revert --no-edit <revert-of-later-sha-1>      # newest applied first
```

Then the fix, **in its own commit**, so the restoration can be reviewed without
it and a future rollback can target one or the other:

```bash
$EDITOR src/...                                   # the actual fix
git add -A
git commit -m "Fix the bug that caused the rollback"

git push -u origin restore-release
gh pr create --base main --fill                   # PR number is the new one
gh pr merge <new-pr-number> --merge               # merge commit, as in §2
```

Check the branch before merging the PR: it should differ from the last commit
before the rollback **only by the fix**.

```bash
git rev-parse <oldest-revert>^        # last commit before the rollback
git diff <that-sha>..restore-release  # should show only the fix commit's changes
```

#### Notes for both options

- **Which commits to undo.** `git log --oneline <merge-sha>..origin/main` is the
  complete list: the merge revert and one revert per later commit. If there was
  only the merge revert, undo that one and nothing else.
- **Merge commits.** `-m 1` is needed only when the commit being reverted is
  itself a merge. If the rollback was delivered as a merged “undo” pull request,
  that merge commit is the thing to undo and it needs `-m 1`; without it Git
  refuses with `error: commit … is a merge but no -m option was given`. The
  revert commits created by `git revert` are ordinary commits, so reverting
  *them* never needs `-m`.
- **Merge the restore PR with a merge commit**, not a squash — the same reason as
  §2: a later rollback needs `git revert -m 1` on it.
- **Keep the fix separate** from the restoration commits in both options. One
  commit that both restores and fixes cannot be reviewed, and cannot be partially
  rolled back later.
- **If you are in a rolled-back state**, the push or the PR merge builds a
  **Staged** production deployment; promote it (§4.1), which also re-enables
  auto-assignment. If you are not, it goes live by itself.
- Do not run `gh pr merge 1` again — it is merged (or closed) and cannot be
  merged twice.
- Do not Instant Rollback “forward” on Hobby: that route only offers the
  immediately previous production deployment, which after §4.2 is the revert
  deployment, not the release. And per the promoting docs, a deployment that was
  already promoted cannot be promoted again — the docs point to a rollback
  instead, and on Hobby a rollback reaches only the immediately previous
  deployment. Use Git.
- **Do not push a throwaway commit to test whether auto-assignment is back.**
  Every push to `main` creates a real production deployment, and on Hobby that
  new deployment becomes the *only* Instant Rollback target — it destroys the
  window this section is trying to manage. Check the state instead: after a
  promotion the production tile no longer shows the rolled-back state and no
  longer offers **Manage**; the docs state that a promotion re-enables
  auto-assignment, and the next genuine release should go live on its own. If it
  does not, promote it explicitly. (A dashboard-free way to read the state was
  **not** verified here.)

**Rehearsed, not assumed.** This sequence was run end-to-end in a scratch
repository — release merge, two later commits, rollback, restore branch, restore
PR, separate fix commit — and the merged result was byte-identical to the
expected tree (pre-rollback `main` plus the fix). It has not been run against this
repository's history.

After the merge: re-run §3, then record the outcome in PR #1 (or the new PR) with
the release SHA, the rollback SHAs and the restore SHA.

### 4.4 If the cause is configuration

A bad `vercel.json` or build setting is fixed by reverting that one file or
setting and letting a new deployment go out — do not roll the whole app back for
it. Two consequences of the sections above still apply:

- that new production deployment makes the *release* — not the old analyzer — the
  immediately previous deployment, so the §4.1 window is gone;
- if a rollback is in effect, the fix arrives Staged and needs a promotion.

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
5. **Nothing else in the repository reads it.** The `api/` directory is gone from
   `main` after the merge, so the key has no consumer left on the release tree.

**Effect of the key on rollback.** Both rollback routes restore code that reads
the key: §4.1 brings back the old deployment, and §4.2 reverts `main` to a tree
that still contains `api/analyze.js`, so the rebuild has the function too.
Because Vercel does not change environment variables during a rollback, that
function finds `GEMINI_API_KEY` and works — **unless you already deleted or
revoked it**, in which case a rolled-back old analyzer has broken AI features.
That is exactly why step 1 exists. Deleting the key can never break the *new*
app, which reads no environment variables, so it cannot itself force a rollback.

## 6. What a rollback means for drafts saved by the new app

This is the first release, so **in the first window** the rollback target is the
old analyzer, and the two apps keep their data in different places. From the
source in `d921d1e`, the old app's only `localStorage` key is `theme` — nothing
in it reads a resume draft, and it has no accounts or server-side storage.

The new app stores its draft under `localStorage["resume-generator/draft"]`
(`format: 1`, including the chosen template and custom sections) plus JSON
backups the user downloads as files.

Consequences of rolling back to the old analyzer (the §4.1 window):

- **Drafts are not deleted.** A Vercel rollback changes which build is served; it
  touches no browser. The `resume-generator/draft` entry stays exactly where it
  is on each device.
- **Drafts are not visible either.** The old build has no code that reads that
  key, so the user's resume simply does not appear. Drafts reappear when a build
  of the new app is live again (§4.3).
- **No compatibility is claimed.** No test proves the old build can read the new
  app's draft or its JSON backup — none can, because the old code has been
  removed from `main` — and nothing in this plan asserts it. Treat a rollback as
  “the new app's data is parked, not migrated”.
- **Users should keep what they need.** Before a rollback, ask anyone who relies
  on a draft to use **Download JSON backup** (or download the PDF/DOCX) and keep
  the file. After the rollback, the browser copy is the only other copy, and it
  is only readable by the new build.
- **Do not clear site data** during a rollback window; that is the one action that
  would destroy drafts that would otherwise come back.

Once a later production deployment exists, a Hobby rollback goes to *that*
deployment instead — an earlier build of the **new** app — and the draft question
above does not arise, because both builds read the same key. (It would if a later
release changed the draft format; none does today.) The old analyzer is then
reachable only through the Git route in §4.2, and the draft consequences are the
ones listed here.

## What this plan could not verify

- **The Vercel plan is now known** (Hobby, from the owner), but the **retention
  policy setting**, the deployment IDs and URLs, the environment-variable list
  and the domain list are dashboard-only. §1.1–1.2 exists because of this.
- **The old deployment's survival.** It holds the production alias today, which
  keeps it, but its creation date is well past the 30-day default and the
  post-alias re-evaluation can take up to 30 days. Whether it will still be
  listed — and therefore whether §4.1 is available — is not knowable in advance.
  That is why §4.2 exists.
- **Whether a restored (Recently Deleted) deployment is eligible for Instant
  Rollback.** Not stated in the docs; assume no.
- **Whether a deployment that was auto-assigned to production and never manually
  promoted counts as “already promoted” for the promoting rules.** The docs are
  explicit only for deployments promoted from staging; the plan avoids relying
  on promoting a past production deployment at all.
- **The exact `404` body and headers** for an unmatched path on this project.
  The docs give `404 NOT_FOUND`, but the preview could not be probed from this
  environment: it is behind Vercel Authentication (observed as a redirect to
  the login page) and the writing environment has restricted network access. §3.6
  defines `404` as the pass condition and gives the build-output check as the
  independent confirmation.
- **Header behaviour on the production domain.** `vercel.json` is the only header
  configuration in the repository, but actual `Cache-Control` values were not
  observed on a live response; §3.3 is written as a check, not a fact.
- **`GEMINI_API_KEY`'s current state** (exists, scopes, last use). Only its
  *name* was read from `d921d1e`; no value was printed and none is stored here.
- **A real screen reader, a real phone, and Word opening the DOCX.** §1.4 makes
  them a release gate precisely because they cannot be automated here.

Vercel docs relied on, with the date each page states: Instant Rollback
(2026-07-07), Deployment Retention (2026-09-16), Promoting Deployments
(2026-06-26), `NOT_FOUND` (2026-08-10).
