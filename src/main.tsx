import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { RouterProvider, matchRoute, useRouter } from "./router";
import { Layout } from "./site/Layout";
import { Landing } from "./pages/Landing";
import { NotFound } from "./pages/NotFound";

/**
 * The editor owns the Typst compiler, the DOCX writer and the draft storage,
 * so it is its own chunk: the landing page never downloads any of it. Vite
 * splits it because of this `lazy()` import, not because of a heuristic.
 */
const EditorPage = lazy(() => import("./App"));
const PrivacyPage = lazy(() => import("./pages/Privacy").then((module) => ({ default: module.Privacy })));
const TermsPage = lazy(() => import("./pages/Terms").then((module) => ({ default: module.Terms })));

function Loading({ label }: { label: string }) {
  return (
    <div className="site-container py-16" role="status">
      <p className="folio">{label}</p>
    </div>
  );
}

function Site() {
  const { path } = useRouter();
  const route = matchRoute(path);

  return (
    <Layout>
      {route === "/" && <Landing />}
      {route === "/app" && (
        <Suspense fallback={<Loading label="Loading the editor…" />}>
          <EditorPage />
        </Suspense>
      )}
      {route === "/privacy" && (
        <Suspense fallback={<Loading label="Loading the privacy policy…" />}>
          <PrivacyPage />
        </Suspense>
      )}
      {route === "/terms" && (
        <Suspense fallback={<Loading label="Loading the terms…" />}>
          <TermsPage />
        </Suspense>
      )}
      {route === null && <NotFound />}
    </Layout>
  );
}

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root element");

createRoot(container).render(
  <StrictMode>
    <RouterProvider>
      <Site />
    </RouterProvider>
  </StrictMode>,
);
