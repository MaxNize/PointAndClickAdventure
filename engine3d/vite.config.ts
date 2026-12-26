import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { deliveryService } from "./tools/figurenraum/service.ts";
import { ALIAS, BASE, CONTENT_DIR, GAME, ROOT, WORLD_DIR } from "./tools/lib/alias.mjs";
import { builtAssets } from "./tools/lib/builtAssets.mjs";
import { layerText, refuseDraft } from "./tools/lib/games.mjs";

/** Ordner als Pfad ab Projektwurzel, so beginnen die Schlüssel von `import.meta.glob` */
const folder = (dir: string) => `/${dir.replaceAll("\\", "/")}/`;
/** Eine Schicht nennt dem Browser die Ordner ihres Grundspiels und den Text ihrer schicht.json. Nach einer Änderung an ihr neu starten. */
const layer = BASE ? { content: folder(BASE.content), world: folder(BASE.world), text: layerText(GAME, ROOT) } : null;

export default defineConfig({
  root: ROOT,
  plugins: [{ name: "vorlaeufig", apply: "build", buildStart: () => refuseDraft(GAME) }, react(), builtAssets(`${ROOT}assets-out`), deliveryService(ROOT)],
  resolve: { alias: ALIAS },
  publicDir: "assets-out",
  define: { __CONTENT_DIR__: JSON.stringify(folder(CONTENT_DIR)), __WORLD_DIR__: JSON.stringify(folder(WORLD_DIR)), __LAYER__: JSON.stringify(layer), __GAME__: JSON.stringify({ id: GAME.id, title: GAME.title }) },
  // Wer mehrere Stände zugleich startet, gibt jedem seinen Port. Ist er belegt, soll der Start scheitern statt auszuweichen.
  server: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  preview: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  build: { target: "esnext", rollupOptions: { input: ["index.html", "probe.html", "viewer.html", "klang.html"] } },
});
