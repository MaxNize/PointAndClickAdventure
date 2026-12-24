import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { ALIAS, CONTENT_DIR, ROOT } from "./tools/lib/alias.mjs";
import { builtAssets } from "./tools/lib/builtAssets.mjs";

export default defineConfig({
  root: ROOT,
  plugins: [react(), builtAssets(`${ROOT}assets-out`)],
  resolve: { alias: ALIAS },
  publicDir: "assets-out",
  define: { __CONTENT_DIR__: JSON.stringify(`/${CONTENT_DIR.replaceAll("\\", "/")}/`) },
  // Wer mehrere Stände zugleich startet, gibt jedem seinen Port. Ist er belegt, soll der Start scheitern statt auszuweichen.
  server: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  preview: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  build: { target: "esnext", rollupOptions: { input: ["index.html", "probe.html", "viewer.html", "klang.html"] } },
});
