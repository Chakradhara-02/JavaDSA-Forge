import { build } from "esbuild";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  server: { proxy: { "/api": "http://127.0.0.1:3187" } },
  preview: { proxy: { "/api": "http://127.0.0.1:3187" } },
  plugins: [
    react(),
    tailwind(),
    {
      name: "dev-push",
      configureServer(server) {
        server.middlewares.use("/sw.js", async (_req, res, next) => {
          try {
            const result = await build({
              entryPoints: ["src/reminders/worker.ts"],
              bundle: true,
              write: false,
              format: "iife",
            });
            res.setHeader("Content-Type", "application/javascript");
            res.end(result.outputFiles[0].contents);
          } catch (e) {
            next(e);
          }
        });
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "curriculum", test: /curriculum[.]json/ },
            { name: "time", test: /node_modules[\\/]luxon/ },
            { name: "storage", test: /node_modules[\\/]dexie/ },
          ],
        },
      },
    },
  },
});
