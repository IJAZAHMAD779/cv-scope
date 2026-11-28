# Before you publish: Privacy and Terms

The two policy pages (`src/pages/Privacy.tsx`, `src/pages/Terms.tsx`) are written
from what this repository and its host actually do. They are not legal advice.
This is the list of facts to confirm — and the places to change if a fact turns
out differently — before the pages are treated as final.

Effective date on both pages: **28 November 2026**. Change it in the two files
and here if publishing happens on another date.

## 1. Facts to confirm

| Claim on the page | How to confirm it | Where to edit if it changes |
|---|---|---|
| The draft is stored only in `localStorage` under `resume-generator/draft` | `src/storage/local.ts`, and the `STORAGE_KEY` unit tests | `Privacy.tsx` §"What the app stores on your device" |
| No resume content is uploaded | `src/typst/`, `src/editor/*`, `src/App.tsx`: no `fetch`/`XHR` with draft data; `tests/e2e/production.spec.ts` asserts no network on typing or export | `Privacy.tsx` same section; `README.md` §Privacy |
| No analytics, ads, tracking pixels or third-party runtime requests | `grep -ri "analytics\|gtag\|plausible\|segment\|sentry" src/ dist/assets/*.js` should return nothing but the policy's own wording | `Privacy.tsx` §"What the site downloads" |
| The app sets no cookies | `grep -rn "document.cookie\|Set-Cookie" src/` | `Privacy.tsx` same section |
| Vercel keeps request logs and may process data outside Pakistan | Vercel's current privacy policy and DPA (<https://vercel.com/legal/privacy-policy>); retention per the plan (Hobby) — the page deliberately does not state a number | `Privacy.tsx` §"Hosting and server logs" |
| Free, no account, no payment | `src/App.tsx`: no auth, no billing | `Terms.tsx` §1 |
| No ATS guarantee | The product does not parse resumes at all in this build; nothing to guarantee | `Terms.tsx` §3 |
| Governing law is Pakistan; no forum is named | The owner's decision is the law only. The forum is still open — see §2, item 4 | `Terms.tsx` §11 |
| Controller and contact are `IJAZ AHMAD` / the GitHub profile | `Layout.tsx` footer, both policy pages | all three files |
| Licences credited (FAANGPath Simple CC BY 4.0; Engineering Resumes and Classic MIT; NewCM, XCharter, Source Sans 3; Stageshow MIT; unslop CC BY 4.0) | `THIRD_PARTY_NOTICES.md`, `licenses/` | `Layout.tsx` credits list, `Terms.tsx` §6 |

## 2. Decisions that are still the owner's

1. **Contact route.** The pages offer the GitHub profile only, by decision. If an
   email address is ever published, add it to both pages and to the footer;
   do not add it anywhere else first.
2. **Legal name.** The pages say `IJAZ AHMAD`. If a registered business name is
   used for invoicing or tax, the controller line should carry it too.
3. **Domain.** The pages name `cvscope.vercel.app`. If a custom domain is added,
   update both pages (and this checklist) in the same change.
4. **Jurisdiction — open.** The terms state only the governing law (the laws of
   Pakistan) and name no court, city or province, because that choice has not been
   approved. Decide whether to name a forum, or to leave it to the rules that
   already apply, then update `Terms.tsx` §11, `tests/unit/site.test.tsx` and
   `docs/site.md` in the same change. The consumer-rights carve-out in §10–11 is
   deliberately broad; a lawyer may want it narrowed.
5. **Retention language.** The policy says the host "may keep request logs" and
   points at Vercel for details. If a specific retention period is confirmed from
   Vercel's documentation for the Hobby plan, it can be stated; otherwise leave
   it attributed.
6. **Version history.** The pages carry a single "last updated" date. If material
   changes are expected, keep previous versions in `docs/legal/`.

## 3. Checks to run against the deployed site

The sandbox that produced these pages has no browser and no route to Vercel, so
these are for the owner or CI:

```bash
# A real 404 with the custom page, not a 200 shell and not a 405 from a function
curl -s -o /dev/null -w "%{http_code}\n" https://cvscope.vercel.app/api/analyze   # expect 404
curl -s -o /dev/null -w "%{http_code}\n" https://cvscope.vercel.app/nonsense      # expect 404
curl -s https://cvscope.vercel.app/nonsense | grep -c "not part of CV Scope"      # expect 1

# The pages render directly and are not swallowed by a rewrite
curl -s -o /dev/null -w "%{http_code}\n" https://cvscope.vercel.app/privacy       # expect 200
curl -s -o /dev/null -w "%{http_code}\n" https://cvscope.vercel.app/terms         # expect 200
```

Then, in a real browser: open `/privacy` and `/terms` at 200% zoom and on a
phone, follow every link (including the two cross-links), and confirm the
footer credits match `THIRD_PARTY_NOTICES.md`.

## 4. What these pages deliberately do not say

- They do not claim GDPR, CCPA or any other regime is satisfied; no compliance
  review was done.
- They do not state a retention period for Vercel logs, because it is the host's
  policy and the Hobby plan's details should be quoted from Vercel, not guessed.
- They do not promise ATS compatibility, employment outcomes or file fidelity.
- They do not list a DPO, a company number or an address, because none exists.
