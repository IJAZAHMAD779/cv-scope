/* global process */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env variables into process.env during local dev if present
if (fs.existsSync(path.resolve(__dirname, ".env"))) {
  const envText = fs.readFileSync(path.resolve(__dirname, ".env"), "utf8");
  for (const line of envText.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const [key, ...vals] = trimmed.split("=");
      if (key && vals.length > 0 && !process.env[key.trim()]) {
        process.env[key.trim()] = vals.join("=").trim();
      }
    }
  }
}

function apiAnalyzePlugin() {
  return {
    name: "api-analyze-plugin",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith("/api/analyze")) {
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify({ error: "Method Not Allowed" }));
          }

          let bodyStr = "";
          req.on("data", (chunk) => {
            bodyStr += chunk;
          });
          req.on("end", async () => {
            try {
              let body = {};
              if (bodyStr) {
                try {
                  body = JSON.parse(bodyStr);
                } catch (e) {
                  void e;
                }
              }

              const mockReq = { method: req.method, body, headers: req.headers };
              const mockRes = {
                status(code) {
                  res.statusCode = code;
                  return mockRes;
                },
                json(data) {
                  res.setHeader("Content-Type", "application/json");
                  res.end(JSON.stringify(data));
                  return mockRes;
                },
              };

              const analyzeModule = await server.ssrLoadModule("/api/analyze.js");
              await analyzeModule.default(mockReq, mockRes);
            } catch (err) {
              console.error("Local API analyze error:", err);
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  error: err.message || "Internal Server Error",
                  code: "DEV_SERVER_ERROR",
                })
              );
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiAnalyzePlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});