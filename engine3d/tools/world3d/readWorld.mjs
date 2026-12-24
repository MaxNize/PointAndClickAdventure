// Node-Adapter für world3d/, samt Vorrat für alle Spiele (src/world/stock.ts), und die Asset-Berichte. Anders als JSON.parse meldet er doppelte Schlüssel in einer Datei:
// JSON.parse nähme still den letzten, ein Teil der Arbeit wäre weg.
import fs from "node:fs";
import path from "node:path";
import { withStock } from "../../src/world/stock.ts";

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

/** @returns {{ files: Record<string, unknown>, issues: import("../../src/world/issues.ts").Issue[] }} */
export function readWorld(root, { world = "world3d" } = {}) {
  const files = {};
  const issues = [];
  const add = (code, file, message, at) => issues.push({ level: "error", code, file, path: at, message });
  const own = listJson(path.resolve(root, world)), all = world === "world3d" ? own : withStock(listJson(path.join(root, "world3d")), own);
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

/** Namen der Knoten, Clips und Materialien je Asset aus `assets-out/<asset>.report.json`. Erwartet `nodes`: Liste voller Namen wie `part:rad`. */
export function readAssetNodes(root) {
  const nodes = new Map(), clips = new Map(), materials = new Map();
  const issues = [];
  const dir = path.join(root, "assets-out");
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".report.json")) : []) {
    const file = `assets-out/${name}`;
    try {
      const report = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
      if (!Array.isArray(report.nodes) || !report.nodes.every((n) => typeof n === "string")) throw new Error("„nodes“ muss eine Liste von Knotennamen sein");
      nodes.set(name.replace(/\.report\.json$/, ""), report.nodes);
      clips.set(name.replace(/\.report\.json$/, ""), (report.clips ?? []).map((c) => c.name));
      materials.set(name.replace(/\.report\.json$/, ""), Object.keys(report.materials ?? {}));
    } catch (e) {
      issues.push({ level: "error", code: "room3d.report-invalid", file, message: `${e.message}. Neu bauen mit „npm run assets“` });
    }
  }
  return { nodes, clips, materials, issues };
}
