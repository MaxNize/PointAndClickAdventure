// Leitet content3d/ aus der Demo ab. Reine Funktionen: Quelle hinein, fertige Dateien heraus.
// Alle Abweichungen stehen in overlay.json (Text, Logik) und grundriss.json (Geometrie), was die Demo nicht hat, als ganze
// Datei unter eigene/. Nirgends sonst.
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { formatJson } from "./formatJson.mjs";

/** Abbruch mit stabilem Code, `${code} ${datei}: ${meldung}`. */
export class DeriveError extends Error {
  constructor(code, file, message) {
    super(`${code} ${file}: ${message}`);
    this.code = code;
  }
}

/** "hotspots.hotspot-fass.verbs.look[0].text" → ["hotspots", "hotspot-fass", "verbs", "look", 0, "text"] */
export const parsePath = (p) => [...p.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((m) => (m[2] === undefined ? m[1] : Number(m[2])));

/** Elternobjekt und letzter Schlüssel zu einem Pfad. Fehlt unterwegs etwas, bricht die Ableitung ab. */
export function locate(root, file, pfad) {
  const keys = parsePath(pfad);
  const last = keys.pop();
  let parent = root;
  for (const k of keys) parent = parent?.[k];
  if (parent === null || typeof parent !== "object" || !(last in parent))
    throw new DeriveError("overlay.path-missing", file, `Pfad „${pfad}“ gibt es im Original nicht`);
  return { parent, key: last };
}

/** Alle Dateien eines Ordners als Map „pfad/mit/schrägstrich“ → Text. */
export function readTree(dir) {
  const out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const rel of fs.readdirSync(dir, { recursive: true })) {
    const full = path.join(dir, rel);
    // Je nach Git-Einstellung liegt die Demo mit CRLF auf der Platte.
    if (fs.statSync(full).isFile()) out.set(rel.split(path.sep).join("/"), fs.readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  return out;
}

/** Gehört die Datei zu den behaltenen Ordnern oder, ganz oben, zu den genannten Dateien? */
export function isKept(file, keep) {
  if (!file.includes("/")) return keep.dateien.includes(file);
  const [kind, name] = file.split("/");
  return name !== undefined && (keep[kind] ?? []).includes(name.replace(/\.json$/, ""));
}

function applyOverlay(json, overlay) {
  const target = (file) => json.get(file) ?? (() => { throw new DeriveError("overlay.file-missing", file, "Datei fehlt im Original oder in „behalten“"); })();
  for (const { datei, pfad, alt, neu } of overlay.ersetzen) {
    const { parent, key } = locate(target(datei), datei, pfad);
    if (!isDeepStrictEqual(parent[key], alt))
      throw new DeriveError("overlay.alt-mismatch", datei, `${pfad} ist ${JSON.stringify(parent[key])}, overlay.json erwartet ${JSON.stringify(alt)}`);
    parent[key] = structuredClone(neu);
  }
  for (const [list, join] of [[overlay.voranstellen, (a, b) => [...b, ...a]], [overlay.anhaengen, (a, b) => [...a, ...b]]]) {
    for (const { datei, pfad, neu } of list) {
      const { parent, key } = locate(target(datei), datei, pfad);
      if (!Array.isArray(parent[key])) throw new DeriveError("overlay.not-a-list", datei, `${pfad} ist keine Effektliste`);
      parent[key] = join(parent[key], structuredClone(neu));
    }
  }
  for (const { datei, pfad, neu } of overlay.einfuegen) {
    const { parent, key } = locate(target(datei), datei, pfad);
    if (!Array.isArray(parent)) throw new DeriveError("overlay.not-a-list", datei, `${pfad} ist kein Listenelement`);
    parent.splice(key, 0, ...structuredClone(neu));
  }
}

/** Zeile eines ergänzten Hotspots in room.svg */
export const hotspotLine = (id, { x, y, width, height }) => `    <rect id="${id}" x="${x}" y="${y}" width="${width}" height="${height}" fill="transparent"/>\n`;

/**
 * Ergänzt Hotspots, die es in der Demo nicht gibt: in room.json und als Rechteck in der Gruppe `hotspots` der room.svg daneben,
 * denn der Kern verlangt zu jedem Hotspot eine Form.
 */
function addHotspots(json, texts, list) {
  for (const { datei, id, hotspot, form } of list) {
    const room = json.get(datei), file = datei.replace(/\.json$/, ".svg"), svg = texts.get(file);
    if (!room || svg === undefined) throw new DeriveError("overlay.file-missing", room ? file : datei, "Datei fehlt im Original oder in „behalten“");
    if (room.hotspots?.[id] || svg.includes(`id="${id}"`)) throw new DeriveError("overlay.hotspot-exists", datei, `„${id}“ gibt es schon, ändern geht über „ersetzen“`);
    const start = svg.indexOf('<g id="hotspots">'), end = start < 0 ? -1 : svg.indexOf("  </g>", start);
    if (end < 0) throw new DeriveError("overlay.path-missing", file, "Gruppe „hotspots“ fehlt");
    room.hotspots = { ...room.hotspots, [id]: structuredClone(hotspot) };
    texts.set(file, svg.slice(0, end) + hotspotLine(id, form) + svg.slice(end));
  }
}

const position = ([x, y]) => ({ x, y });

/** Verlangt, dass Raum und Grundriss dieselben Namen führen. */
function sameKeys(file, what, inRoom, inPlan) {
  const missing = inRoom.filter((k) => !inPlan.includes(k));
  if (missing.length) throw new DeriveError("grundriss.missing", file, `${what} ohne Eintrag in grundriss.json: ${missing.join(", ")}`);
  const extra = inPlan.filter((k) => !inRoom.includes(k));
  if (extra.length) throw new DeriveError("grundriss.unknown", file, `${what} in grundriss.json, aber nicht im Raum: ${extra.join(", ")}`);
}

function applyGeometry(room, plan, file) {
  if (!plan) throw new DeriveError("grundriss.missing", file, `Raum „${room.id}“ fehlt in grundriss.json`);
  sameKeys(file, "Hotspots", Object.keys(room.hotspots ?? {}), Object.keys(plan.hotspots));
  sameKeys(file, "Ebenen", Object.keys(room.layers ?? {}), Object.keys(plan.layers));
  sameKeys(file, "Gegenstände", (room.items ?? []).map((i) => i.item), Object.keys(plan.items));
  sameKeys(file, "Figuren", (room.characters ?? []).map((c) => c.character), Object.keys(plan.characters));
  room.walkable = structuredClone(plan.walkable);
  room.depth = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };
  room.spawns = structuredClone(plan.spawns);
  for (const [name, baseline] of Object.entries(plan.layers)) room.layers[name].baseline = baseline;
  for (const [id, h] of Object.entries(plan.hotspots)) Object.assign(room.hotspots[id], { walkTo: position(h.walkTo), facing: h.facing });
  for (const i of room.items ?? []) Object.assign(i, position(plan.items[i.item].at), { walkTo: position(plan.items[i.item].walkTo) });
  for (const c of room.characters ?? []) {
    const p = plan.characters[c.character];
    Object.assign(c, position(p.at), { facing: p.facing, walkTo: position(p.walkTo) });
  }
}

/** Setzt die Ziele aller Gänge einer Zwischensequenz mit eigenem Zielpunkt, in der Reihenfolge der Datei. */
function applyWalks(cutscene, { walkTo }, file) {
  const walks = cutscene.steps.filter((s) => s.type === "walkTo" && s.x !== undefined);
  if (walks.length !== walkTo.length) throw new DeriveError("grundriss.sequence-mismatch", file, `${walks.length} Gänge mit Zielpunkt, grundriss.json nennt ${walkTo.length}`);
  walks.forEach((s, i) => Object.assign(s, position(walkTo[i])));
}

/** @returns {Map<string, string>} Dateien für content3d/, Schlüssel relativ mit Schrägstrich */
export function deriveContent({ source, own = new Map(), overlay, plan }) {
  const out = new Map();
  const json = new Map();
  for (const [file, text] of source) {
    if (!isKept(file, overlay.behalten)) continue;
    if (file.endsWith(".json")) json.set(file, JSON.parse(text));
    out.set(file, text);
  }
  for (const [file, text] of own) {
    if (source.has(file)) throw new DeriveError("overlay.file-exists", file, "liegt unter eigene/, kommt aber schon aus dem Original");
    if (file.endsWith(".json")) json.set(file, JSON.parse(text));
    out.set(file, text);
  }
  applyOverlay(json, overlay);
  addHotspots(json, out, overlay.hotspotsNeu);
  for (const id of overlay.behalten.rooms) {
    const file = `rooms/${id}/room.json`;
    if (!json.has(file)) throw new DeriveError("overlay.file-missing", file, "Raum aus „behalten“ fehlt im Original");
    applyGeometry(json.get(file), plan[id], file);
  }
  for (const file of json.keys()) {
    const id = /^cutscenes\/(.+)\.json$/.exec(file)?.[1];
    if (id !== undefined) applyWalks(json.get(file), plan.sequenzen[id] ?? { walkTo: [] }, file);
  }
  for (const id of Object.keys(plan.sequenzen)) if (!json.has(`cutscenes/${id}.json`)) throw new DeriveError("grundriss.unknown", `cutscenes/${id}.json`, "Zwischensequenz steht in grundriss.json, aber nicht in content3d");
  for (const [file, value] of json) out.set(file, formatJson(value));
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Quelle, Abweichungen und Grundriss aus dem Projektordner. */
export function readInputs(root) {
  const json = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
  return {
    source: readTree(path.join(root, "../demo")),
    own: readTree(path.join(root, "tools/content3d/eigene")),
    overlay: json("tools/content3d/overlay.json"),
    plan: json("tools/content3d/grundriss.json"),
  };
}

/** Unterschiede zwischen erwarteten und vorhandenen Dateien, je Datei eine Zeile. */
export function compareTrees(expected, actual) {
  const out = [];
  for (const [file, text] of expected) {
    if (!actual.has(file)) out.push(`fehlt: ${file}`);
    else if (actual.get(file) !== text) {
      const [a, b] = [actual.get(file).split("\n"), text.split("\n")];
      const i = b.findIndex((line, n) => line !== a[n]);
      out.push(`anders: ${file}:${(i < 0 ? b.length : i) + 1}\n    ist   ${a[i] ?? "(Ende)"}\n    soll  ${b[i] ?? "(Ende)"}`);
    }
  }
  for (const file of actual.keys()) if (!expected.has(file)) out.push(`überzählig: ${file}`);
  return out;
}
