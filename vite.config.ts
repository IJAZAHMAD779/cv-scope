import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Typst's wasm bundle is large; keep it out of the dependency optimizer.
  optimizeDeps: { exclude: ["@myriaddreamin/typst.ts"] },
  server: {
    host: true, // reachable through a container/preview proxy, not just localhost
    allowedHosts: true,
  },
  worker: { format: "es" },
});
