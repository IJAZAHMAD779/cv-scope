/**
 * A very small client-side router.
 *
 * The site has three real documents (`/`, `/app`, the legal pages) and no
 * nested routes, so a dependency would be more machinery than the job needs.
 * It keeps the browser in charge: real `<a href>` links, `pushState` on
 * navigation, `popstate` on back and forward.
 *
 * The server side matters as much as this file: `vercel.json` rewrites only
 * the three known paths to `index.html`, and everything else is served by
 * `404.html` with a real 404 status. That is why this router never needs a
 * catch-all rewrite, and why `/api/analyze` cannot quietly return the app.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

/** The paths the app itself owns. Everything else is a 404. */
export const SITE_ROUTES = ["/", "/app", "/privacy", "/terms"] as const;
export type SiteRoute = (typeof SITE_ROUTES)[number];

/** `/app/` and `/app` are the same page; `/` stays `/`. */
export function normalizePath(pathname: string): string {
  if (!pathname) return "/";
  const rooted = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (rooted.length > 1) return rooted.replace(/\/+$/, "") || "/";
  return "/";
}

/** The route for a path, or `null` when the path is not one of ours. */
export function matchRoute(pathname: string): SiteRoute | null {
  const path = normalizePath(pathname);
  const route = SITE_ROUTES.find((candidate) => candidate === path);
  return route ?? null;
}

interface RouterValue {
  path: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterValue | null>(null);

/** Scrolls to `#hash` after the new page has painted, once. */
function useHashScroll(path: string): void {
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    let frame = 0;
    // Two frames: one for React's commit, one for layout of the new page.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [path]);
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useHashScroll(path);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href);
      return;
    }
    const next = normalizePath(url.pathname);
    const method = options?.replace ? "replaceState" : "pushState";
    window.history[method]({}, "", url.href);
    setPath(next);
    if (!url.hash) window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const value = useMemo(() => ({ path, navigate }), [path, navigate]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) throw new Error("useRouter must be used inside <RouterProvider>");
  return value;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * A real link. Modified clicks, middle clicks and `target` are left to the
 * browser, so "open in a new tab" behaves the way people expect.
 */
export function Link({ href, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter();
  const isModified = (event: MouseEvent<HTMLAnchorElement>) =>
    event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;

  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || isModified(event)) return;
        if (rest.target && rest.target !== "_self") return;
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return; // let the browser leave
        event.preventDefault();
        navigate(`${url.pathname}${url.search}${url.hash}`);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
