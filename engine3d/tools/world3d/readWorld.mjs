// Node-Adapter für world3d/, samt Vorrat für alle Spiele (src/world/stock.ts), und die Asset-Berichte. Anders als JSON.parse meldet er doppelte Schlüssel in einer Datei:
// JSON.parse nähme still den letzten, ein Teil der Arbeit wäre weg.
import fs from "node:fs";
import path from "node:path";
import { parseLayer } from "../../src/world/layer.ts";
import { joinWorlds } from "../../src/world/layerWorld.ts";
import { withStock } from "../../src/world/stock.ts";
import { readGlb } from "../check/glb.mjs";
import { levelsOf, stackOf } from "../lib/games.mjs";

/** Doppelte Schlüssel eines gültigen JSON-Texts als [{ path, line }]. */
export function duplicateKeys(text) {
  const out = [];
  const stack = [];
  // Zeichenketten und Klammern genügen: Zahlen, true, false und null tragen keine Schlüssel.
  for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]]/g)) {
    const top = stack.at(-1);
    if (m[0] === "{" || m[0] === "[") stack.push({ keys: new Set(), key: undefined });
    else if (m[0] === "}" || m[0] === "]") stack.pop();
    else if (/^\s*:/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 50))) {
      const key = JSON.parse(m[0]);
      if (top.keys.has(key)) out.push({ path: [...stack.slice(0, -1).map((s) => s.key), key].filter((k) => k !== undefined).join("."), line: text.slice(0, m.index).split("\n").length });
      top.keys.add(key);
      top.key = key;
    }
  }
  return out;
}

/** Alle JSON-Dateien eines Ordners: `world3d/<pfad darin>` → voller Pfad */
const listJson = (dir) => Object.fromEntries((fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }) : [])
  .map((f) => f.split(path.sep).join("/")).filter((f) => f.endsWith(".json")).sort().map((f) => [`world3d/${f}`, path.join(dir, f)]));

/** Liest und parst die Dateien aus `listJson`. */
function readFiles(all) {
  const files = {};
  const issues = [];
  const add = (code, file, message, at) => issues.push({ level: "error", code, file, path: at, message });
  for (const [file, full] of Object.entries(all)) {
    if (file.split("/").length !== 3) {
      add("room3d.path-invalid", file, "erwartet world3d/<raum>/<paket>.json");
      continue;
    }
    const text = fs.readFileSync(full, "utf8");
    try { files[file] = JSON.parse(text); } catch (e) {
      add("room3d.json-invalid", file, `kein gültiges JSON: ${e.message}`);
      continue;
    }
    for (const d of duplicateKeys(text)) add("room3d.duplicate-key", file, `steht zweimal in dieser Datei, zuletzt in Zeile ${d.line}`, d.path);
  }
  return { files, issues };
}

const roomsIn = (files) => Object.keys(files).filter((f) => f.endsWith("/base.json")).map((f) => f.split("/")[1]);

/** Je Schicht, die unterste zuerst, ihr `since` und der Ordner für Meldungen, bei der obersten keiner. Was an einer `schicht.json` nicht stimmt, meldet joinStack in layerStack.ts, hier fehlt dann `since`. */
const infosOf = (root, game) => (game.over === undefined || game.content === undefined ? [] : levelsOf(game, root).slice(1)
  .map(({ world, layer }, i, { length }) => ({ since: parseLayer(layer.text, layer.file).layer?.since, world: i === length - 1 ? undefined : world })));

/**
 * Alle 3D-Dateien eines Spiels samt Vorrat. `over`: das Spiel unter einer Schicht. `own`: Räume mit eigener `base.json`,
 * nicht die der Spiele darunter. `extras`: Raum → Assets aus Beigaben aller Ebenen. `origins`: Raum → Herkunft ihrer Einträge. `ownFiles`: Dateien der Schicht allein.
 * `sinces`: ab welchem Flag jede Schicht gilt, die unterste zuerst. Dafür braucht es auch `content`, daneben liegt die `schicht.json`.
 */
export function readWorld(root, { content, world = "world3d", over } = {}) {
  const lists = stackOf({ world, over }).map((level) => listJson(path.resolve(root, level.world))), named = Object.assign({}, ...lists);
  const levels = lists.map(readFiles), mine = levels.at(-1), infos = infosOf(root, { content, world, over }), joined = joinWorlds(levels.map((l) => l.files), infos);
  // Der Vorrat kommt erst nach dem Zusammenführen dazu, sonst gälte er als Datei beider Seiten.
  const stock = readFiles(world === "world3d" ? {} : Object.fromEntries(Object.entries(withStock(listJson(path.join(root, "world3d")), {})).filter(([file]) => !(file in named))));
  return { files: { ...stock.files, ...joined.files }, issues: [...stock.issues, ...levels.flatMap((l) => l.issues), ...joined.issues], own: new Set(roomsIn(mine.files)), extras: joined.extras, origins: joined.origins, ownFiles: mine.files, sinces: infos.map(({ since }) => since) };
}

/** Knotenbaum aus `assets-out/<asset>.glb`, `undefined`, wenn die Datei fehlt */
export function readAssetTree(root, asset) {
  const file = path.join(root, "assets-out", `${asset}.glb`);
  return fs.existsSync(file) ? readGlb(fs.readFileSync(file)).json : undefined;
}

/** Ohne `palettes` prüfte niemand die gemalten Fassungen: Der Bericht muss jede nennen, die es als Knoten gibt. */
function versionsIn({ nodes, palettes = {} }) {
  const listed = new Set(Object.values(palettes).flat()), lost = [...new Set(nodes.filter((n) => n.startsWith("palette:")))].filter((n) => !listed.has(n.slice("palette:".length)));
  if (lost.length) throw new Error(`„palettes“ nennt ${lost.map((n) => `„${n}“`).join(", ")} nicht, der Knoten steht aber unter „nodes“`);
  return palettes;
}

/** Namen der Knoten, Clips und Materialien je Asset aus `assets-out/<asset>.report.json`. Erwartet `nodes`: Liste voller Namen wie `part:rad`. `painted`: Fassungen je Farbwelt, nur bei Assets, die welche haben. */
export function readAssetNodes(root) {
  const nodes = new Map(), clips = new Map(), materials = new Map(), painted = new Map();
  const issues = [];
  const dir = path.join(root, "assets-out");
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".report.json")) : []) {
    const file = `assets-out/${name}`;
    try {
      const report = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
      if (!Array.isArray(report.nodes) || !report.nodes.every((n) => typeof n === "string")) throw new Error("„nodes“ muss eine Liste von Knotennamen sein");
      const versions = versionsIn(report);
      nodes.set(name.replace(/\.report\.json$/, ""), report.nodes);
      clips.set(name.replace(/\.report\.json$/, ""), (report.clips ?? []).map((c) => c.name));
      materials.set(name.replace(/\.report\.json$/, ""), Object.keys(report.materials ?? {}));
      if (Object.keys(versions).length) painted.set(name.replace(/\.report\.json$/, ""), versions);
    } catch (e) {
      issues.push({ level: "error", code: "room3d.report-invalid", file, message: `${e.message}. Neu bauen mit „npm run assets“` });
    }
  }
  return { nodes, clips, materials, painted, issues };
}
