// Vite-Plugin: `import built from "virtual:built-assets"` liefert die Namen aller GLB in assets-out. So fragt die Seite
// nie nach einer Datei, die es noch nicht gibt, und die Bühne zeigt für jedes fehlende Asset den Graukasten.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { normalOf } from "../../assets-src/kit/figur/limits.ts";

const ID = "virtual:built-assets", RESOLVED = `\0${ID}`;

/** `sources`: Quellen der Assets. Eine feine Fassung ohne Quelle ist übrig geblieben, das Spiel nähme sie sonst statt der normalen. */
export function listBuilt(dir, sources = path.join(dir, "../assets-src")) {
  const built = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".glb")).map((f) => f.slice(0, -4)) : [];
  return built.filter((id) => normalOf(id) === undefined || fs.existsSync(path.join(sources, id, "index.ts"))).sort();
}

/** Je Raum mit Lichtdatei die Assets, deren GLB nicht mehr zu ihr passt (tools/licht). */
export function listLights(dir) {
  const folder = path.join(dir, "licht"), hash = (id) => { const file = path.join(dir, `${id}.glb`); return fs.existsSync(file) ? createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16) : undefined; };
  if (!fs.existsSync(folder)) return {};
  return Object.fromEntries(fs.readdirSync(folder).filter((f) => f.endsWith(".json")).sort().map((f) => {
    const { hashes } = JSON.parse(fs.readFileSync(path.join(folder, f), "utf8"));
    return [f.slice(0, -5), Object.keys(hashes).filter((id) => hash(id) !== hashes[id])];
  }));
}

/** Das Modul selbst. `list` nennt Modelle und Licht erst, wenn jemand danach fragt. */
export const listModule = (list) => ({
  name: "built-assets",
  resolveId: (id) => (id === ID ? RESOLVED : undefined),
  load(id) { if (id !== RESOLVED) return undefined; const { models, lights } = list(); return `export default ${JSON.stringify(models)};\nexport const lights = ${JSON.stringify(lights)};`; },
});

export function builtAssets(dir) {
  return {
    ...listModule(() => ({ models: listBuilt(dir), lights: listLights(dir) })),
    // Vite kopiert assets-out ganz. Geprüfte Lieferungen (npm run figur, Figurenraum) gehören nicht ins Spiel.
    writeBundle: ({ dir: dist }) => { if (dist) fs.rmSync(path.join(dist, "pruefung"), { recursive: true, force: true }); },
    configureServer(server) {
      server.watcher.add(dir);
      // Neu gebautes oder gelöschtes Asset: Liste erneuern und Seite neu laden.
      server.watcher.on("all", (event, file) => {
        if (event === "addDir" || event === "unlinkDir" || path.dirname(path.resolve(file)) !== path.resolve(dir) || !file.endsWith(".glb")) return;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}
