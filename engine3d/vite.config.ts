import fs from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { deliveryService } from "./tools/figurenraum/service.ts";
import { ALIAS, CONTENT_DIR, GAME, ROOT, WORLD_DIR } from "./tools/lib/alias.mjs";
import { basePath } from "./tools/lib/basePath.mjs";
import { buildName, gitIn } from "./tools/lib/buildName.mjs";
import { builtAssets } from "./tools/lib/builtAssets.mjs";
import { levelsOf, namesOf, refuseDraft } from "./tools/lib/games.mjs";

/** Ordner als Pfad ab Projektwurzel, so beginnen die Schlüssel von `import.meta.glob` */
const folder = (dir: string) => `/${dir.replaceAll("\\", "/")}/`;
/** Eine Schicht nennt dem Browser die Ordner aller Ebenen und den Text jeder schicht.json. Nach einer Änderung an einer neu starten. */
const levels = levelsOf(GAME, ROOT).map(({ content, world, layer }) => ({ content: folder(content), world: folder(world), layer }));

const names = namesOf(GAME);
/** Der Titel im Tab steht schon in der Seite, die der Server schickt, nicht erst nach dem Laden. Andere Seiten haben ihren eigenen. */
/** Als Daten in der Seite, damit das Symbol unter jedem Unterpfad stimmt. */
const icon = "icon" in GAME ? `data:image/svg+xml;base64,${fs.readFileSync(new URL(GAME.icon as string, import.meta.url)).toString("base64")}` : "data:,";
const pageTitle = (html: string) => html.replace("<title></title>", `<title>${names.page}</title>`).replace('href="data:,"', `href="${icon}"`);

export default defineConfig({
  root: ROOT,
  base: basePath(process.env),
  plugins: [{ name: "vorlaeufig", apply: "build", buildStart: () => refuseDraft(GAME) }, { name: "seitentitel", transformIndexHtml: pageTitle }, react(), builtAssets(`${ROOT}assets-out`), deliveryService(ROOT)],
  resolve: { alias: ALIAS },
  publicDir: "assets-out",
  define: { __CONTENT_DIR__: JSON.stringify(folder(CONTENT_DIR)), __WORLD_DIR__: JSON.stringify(folder(WORLD_DIR)), __LEVELS__: JSON.stringify(levels.length > 1 ? levels : null), __GAME__: JSON.stringify(names), __BUILD__: JSON.stringify(buildName(gitIn(ROOT))) },
  // Wer mehrere Stände zugleich startet, gibt jedem seinen Port. Ist er belegt, soll der Start scheitern statt auszuweichen.
  server: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  preview: { port: Number(process.env.PORT ?? 5301), strictPort: true, host: "127.0.0.1" },
  build: { target: "esnext", rollupOptions: { input: ["index.html", "probe.html", "viewer.html", "klang.html"] } },
});
