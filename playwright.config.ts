import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the **production build**.
 *
 * `npm run build` writes `dist/` (hashed assets, and the Typst wasm modules are
 * copied into `public/typst/` by the prebuild step) and `vite preview` serves
 * exactly those files. So these specs cover what Vercel serves: hashed asset
 * names, no dev server client, real cache headers, and the lazy chunks that only
 * load when a template or the DOCX writer is first used.
 *
 * The first render downloads the 29 MB engine and compiles, so timeouts here are
 * generous on purpose. Nothing is retried to hide a failure: retries exist only
 * to absorb a genuinely flaky network hiccup on CI runners.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 90_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  // The `github` reporter turns failures into check-run annotations, which are
  // readable through the API even when the raw job log is not.
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    video: "off",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // Build, then serve the built files: no dev server, no HMR client.
    command: "npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
