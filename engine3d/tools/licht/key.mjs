// Fingerabdruck eines Raums: alles, wovon seine Lichtdatei abhängt. Steht im Kopf der Datei. Stimmt er noch, überspringt
// `npm run licht` den Raum, sonst meldet ihn der Prüfschritt „licht“.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../lib/alias.mjs";

/** Strahlen je Probe ohne `--entwurf` */
export const RAYS = 256;
/** Strahlen je Probe mit `--entwurf`. Daran erkennt der Prüfschritt „licht“ einen Entwurf. */
export const DRAFT_RAYS = 32;
/** Daran ändert das Licht nichts, außer an den Zielen unter `dissolves` (`dissolveTargets`). Was in effekte.json und szenen.json stehen darf, prüft src/world/fileRules.ts. */
export const SILENT = ["sounds.json", "cameras.json", "figuren.json", "effekte.json", "szenen.json"];
/** Rechenschritt und die Dateiform, dazu die Umrechnung der Lichtwerte */
const CODE = ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts"];

/**
 * `look.picture` sind Belichtung, Leuchten und Vignette des fertigen Bildes. `look.palette` und `role` sagen, wie das fertige Licht
 * später umgerechnet wird (src/world/palettes.ts). Gebacken wird davon nichts.
 */
function bakedPart(file) {
  const { look, ...rest } = JSON.parse(fs.readFileSync(file, "utf8"));
  if (look) { delete look.picture; delete look.palette; }
  for (const lamp of Object.values(rest.lights ?? {})) delete lamp.role;
  return Buffer.from(JSON.stringify({ ...rest, look }));
}

/**
 * Modelle und Knoten, die sich auflösen (`dissolves` in effekte.json), und was von einer Figur zurückbleibt (`leaves`): Es steht erst
 * danach da. Sie werden nicht mitgebacken (buildTargets.ts), Figuren nie. @param {Readonly<Record<string, { asset?: string; node?: string; leaves?: string }>>} [dissolves]
 */
export function dissolveTargets(dissolves = {}) {
  const all = Object.values(dissolves), sorted = (names) => [...new Set(names.filter((n) => n !== undefined))].sort();
  return { assets: sorted(all.flatMap((d) => [d.asset, d.leaves])), nodes: sorted(all.map((d) => d.node)) };
}

/** Ziele eines Raumordners als Text, leer, wenn es keine gibt */
function targetsIn(dir) {
  const file = path.join(dir, "effekte.json");
  if (!fs.existsSync(file)) return "";
  const { assets, nodes } = dissolveTargets(JSON.parse(fs.readFileSync(file, "utf8")).dissolves);
  return assets.length + nodes.length ? JSON.stringify([assets, nodes]) : "";
}

/** Quelltext, von dem das Licht aller Räume abhängt */
function codeFiles(root) {
  const tools = path.join(root, "tools/licht");
  const own = fs.readdirSync(tools).sort().filter((f) => /\.(ts|json)$/.test(f) && !/\.test\.ts$|^(measure|test|build)/.test(f));
  return [...own.map((f) => path.join(tools, f)), ...CODE.map((f) => path.join(root, f))];
}

/** Zeilenenden sind auf jedem Rechner anders. */
const textOf = (file) => Buffer.from(fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n"));

/**
 * `world`: Ordner der 3D-Daten des Spiels. In den Schlüssel geht immer `world3d/<raum>/…` ein, sonst wäre das Licht nach einem
 * Umzug des Ordners veraltet. @param {string} room @param {{ root?: string; rays?: number; world?: string }} [options]
 */
export function lightKey(room, options) {
  const { root, rays, world } = { root: ROOT, rays: RAYS, world: "world3d", ...options };
  const hash = createHash("sha256").update(`strahlen ${rays}\n`), dir = path.resolve(root, world, room);
  const add = (name, bytes) => hash.update(`${name} ${bytes.length}\n`).update(bytes);
  const text = (file) => add(path.relative(root, file).replaceAll("\\", "/"), textOf(file));
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith(".json") || SILENT.includes(f)) continue;
    add(`world3d/${room}/${f}`, (f === "lights.json" ? bakedPart : textOf)(path.join(dir, f)));
  }
  const targets = targetsIn(dir);
  // Nur wenn es Ziele gibt: Alle anderen Räume behalten ihren Schlüssel.
  if (targets) add("dissolves", Buffer.from(targets));
  for (const f of codeFiles(root)) text(f);
  for (const { id } of JSON.parse(fs.readFileSync(path.join(dir, "base.json"), "utf8")).assets) {
    const glb = path.join(root, "assets-out", `${id}.glb`);
    add(id, fs.existsSync(glb) ? fs.readFileSync(glb) : Buffer.alloc(0));
  }
  return hash.digest("hex").slice(0, 16);
}

/** Schlüssel der vorhandenen Lichtdatei, `undefined` ohne Datei oder ohne lesbaren Kopf */
export function bakedKey(room, dir = path.join(ROOT, "assets-out/licht")) {
  try { return fs.existsSync(path.join(dir, `${room}.bin`)) ? JSON.parse(fs.readFileSync(path.join(dir, `${room}.json`), "utf8")).stand : undefined; } catch { return undefined; }
}

/**
 * Hält die Schlüssel beim Start fest. Ein Lauf über alle Räume dauert fast eine Stunde und liest `lights.json` nur einmal
 * am Anfang: Wer einen Raum erst später bestimmte, legte altes Licht unter dem Schlüssel der neuen Werte ab.
 * @param {readonly string[]} rooms @param {{ root?: string; rays?: number; world?: string }} [options]
 */
export function holdKeys(rooms, options) {
  const held = new Map(rooms.map((room) => [room, lightKey(room, options)]));
  return { key: (room) => held.get(room), changed: (room) => held.get(room) !== lightKey(room, options) };
}
