/**
 * The site shell: skip link, navigation, the page, and the footer.
 *
 * One shell for every page, so the editor, the landing page and the legal
 * pages cannot drift apart. The wordmark is deliberately not a heading: each
 * page owns its single `h1`.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouter } from "../router";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/app", label: "Editor" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

export function CropMarks() {
  return (
    <span aria-hidden="true">
      <span className="crop crop-tl" />
      <span className="crop crop-tr" />
      <span className="crop crop-bl" />
      <span className="crop crop-br" />
    </span>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  // A navigation always closes the phone menu.
  useEffect(() => setMenuOpen(false), [path]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-[8px] focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-paper"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur-sm">
        <div className="site-container flex h-14 items-center justify-between gap-4">
          <Link href="/" className="flex items-baseline gap-2.5" aria-label="CV Scope, overview">
            <span className="font-display text-[1.0625rem] leading-none">CV Scope</span>
            <span className="folio hidden sm:inline">resume typesetter</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={path === item.href ? "page" : undefined}
                className="rounded-[8px] px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-ink/5 hover:text-ink aria-[current=page]:text-ink"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/app" className="btn btn-primary ml-2 !px-3.5 !py-1.5">
              Open the editor
            </Link>
          </nav>

          <button
            type="button"
            className="btn btn-secondary lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>

        {menuOpen && (
          <nav id="primary-menu" aria-label="Primary" className="menu-panel border-t border-rule lg:hidden">
            <div className="site-container flex flex-col gap-1 py-3">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={path === item.href ? "page" : undefined}
                  className="rounded-[8px] px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"
                >
                  {item.label}
                </Link>
              ))}
              <Link href="/app" className="btn btn-primary mt-1 self-start">
                Open the editor
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="mt-16 border-t border-rule bg-card">
        <div className="site-container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.4fr]">
          <div>
            <p className="font-display text-base">CV Scope</p>
            <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-ink-soft">
              A resume typesetter that runs in your browser. Your draft is kept on this device, not on a server.
            </p>
            <p className="folio mt-3">Drafts stay in this browser</p>
          </div>

          <nav aria-label="Footer">
            <p className="folio">Pages</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-ink-soft hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="folio">Credits and licences</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              <li>
                Templates: FAANGPath Simple (CC BY 4.0); Engineering Resumes and Classic (MIT). Fonts: New Computer
                Modern (GUST), XCharter (Bitstream Charter licence), Source Sans 3 (SIL OFL 1.1).
              </li>
              <li>
                Design direction from{" "}
                <a className="link" href="https://github.com/heydamir/unslop" target="_blank" rel="noreferrer">
                  unslop
                </a>{" "}
                by Damir Sokolovsky, CC BY 4.0.
              </li>
              <li>
                Demo motion uses{" "}
                <a className="link" href="https://github.com/benjitaylor/skills" target="_blank" rel="noreferrer">
                  Stageshow
                </a>{" "}
                by Benji Taylor, MIT.
              </li>
              <li>Code: MIT. Full notices are in the repository.</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-rule">
          <div className="site-container flex flex-wrap items-center justify-between gap-2 py-4">
            <p className="folio">© 2026 IJAZ AHMAD</p>
            <p className="folio">No account. No upload. No ATS guarantee.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
