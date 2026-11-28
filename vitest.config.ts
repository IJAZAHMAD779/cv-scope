import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests compile real PDFs with the same wasm modules the browser uses.
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
