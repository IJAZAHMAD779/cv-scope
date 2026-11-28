import { Link } from "../router";

/**
 * The 404 page.
 *
 * On Vercel this renders from `404.html` for any path the app does not own,
 * with a real 404 status — including `/api/analyze`, which no longer exists.
 */
export function NotFound() {
  return (
    <div className="site-container flex min-h-[60vh] flex-col justify-center py-16">
      <p className="folio">404 — No such page</p>
      <h1 className="mt-3 max-w-[20ch] font-display text-[clamp(2rem,3.6vw,3rem)] leading-tight">
        This address is not part of CV Scope
      </h1>
      <p className="mt-4 max-w-[54ch] text-sm leading-relaxed text-ink-soft">
        The link may be mistyped or out of date. Unknown addresses on this site — including old API routes — answer
        with this page and a 404 status.
      </p>
      <p className="mt-7 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-primary">
          Go to the overview
        </Link>
        <Link href="/app" className="btn btn-secondary">
          Open the editor
        </Link>
      </p>
    </div>
  );
}
