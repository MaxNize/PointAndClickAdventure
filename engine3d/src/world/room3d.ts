// Setzt world3d/<raum>/base.json und alle Fragmente daneben zu einem Raum zusammen. Reine Funktion: Der Browser liefert
// die Dateien über worldFiles.ts, Node über tools/world3d/readWorld.mjs. Nichts wird überschrieben, Doppeltes ist ein Fehler.
import { annexIssues } from "./annexIssues.ts";
import { misplaced } from "./fileRules.ts";
import { EXTRA } from "./extraChecks.ts";
import { openIssues } from "./openIssues.ts";
import { fromZod, suggest, type Issue } from "./issues.ts";
import { baseSchema, fragmentSchema, SECTIONS, type FloorFinish, type Look, type Room3D, type Section } from "./schema.ts";
import { isInheritedKey } from "./signalHome.ts";
import { SHARED } from "./stock.ts";

/** Aus welcher Datei ein Eintrag stammt, Schlüssel `abschnitt.name`, bei Hotspots `hotspots.name.feld`. */
export type Origins = ReadonlyMap<string, string>;
/** Raum → was an seiner Basis hängt, aber aus einer Beigabe kommt (layerWorld.ts), Schlüssel `abschnitt.name`, auch `assets.name`. Dazu, welche Schicht ein Signal neu setzt (signalHome.ts) */
export type ExtraOrigins = ReadonlyMap<string, Origins>;
export type ComposedRoom = { room: Room3D; origins: Origins };
export type Composed = { rooms: Map<string, ComposedRoom>; issues: Issue[] };

/** Fundstelle eines Knotens, den mehrere Assets haben: Bringt ihn eine Beigabe mit, muss sie weichen. */
export function clashAt(origins: Origins, owners: readonly string[], file: string, path: string): { file: string; path: string } {
  const own = owners.map((id) => `assets.${id}`).find((key) => origins.has(key));
  return own === undefined ? { file, path } : { file: origins.get(own)!, path: own };
}

/** Steht je Raum höchstens einmal, egal in welcher Datei */
type Single = { look?: Look; mood?: string; floor?: FloorFinish };
const BASE = "base.json";

/** `files`: Pfad ab Projektwurzel (`world3d/werkstatt/base.json`) → geparstes JSON. `extras`: damit eine Meldung zur Beigabe nicht die Basis des Grundspiels nennt. */
export function composeRooms(files: Readonly<Record<string, unknown>>, extras: ExtraOrigins = new Map()): Composed {
  const rooms = new Map<string, ComposedRoom>();
  const issues: Issue[] = [];
  const folders = Map.groupBy(Object.keys(files).sort(), (f) => f.split("/")[1] ?? "");
  for (const [id, paths] of folders) {
    if (SHARED.includes(id)) continue;
    const base = `world3d/${id}/${BASE}`;
    if (!paths.includes(base)) {
      const known = [...SHARED, ...[...folders.keys()].filter((f) => folders.get(f)!.includes(`world3d/${f}/${BASE}`))];
      issues.push({ level: "error", code: "room3d.base-missing", file: paths[0]!, message: `im Ordner „${id}“ fehlt ${BASE}. Falscher Raumname? ${suggest(id, known)}` });
      continue;
    }
    // joinWorld hat jede erlaubte Beigabe schon an ihre Basis gehängt.
    const extra = `world3d/${id}/${EXTRA}`;
    if (paths.includes(extra)) issues.push({ level: "error", code: "room3d.extra-only", file: extra, message: `gibt es nur in einer Schicht, zu einem Raum des Grundspiels. Im eigenen Raum gehören Assets nach ${BASE}` });
    const composed = composeRoom(id, [base, ...paths.filter((p) => p !== base && p !== extra)], files, issues, extras.get(id) ?? new Map());
    if (composed) rooms.set(id, composed);
  }
  return { rooms, issues };
}

/** `added`: Beigabe, aus der einer der beiden Einträge kommt. Sie muss dem Grundspiel weichen, egal welche Datei zuerst dran war. */
function takenTwice(path: string, file: string, earlier: string, added: string | undefined): Issue {
  const [at, other] = added === undefined ? [file, earlier] : [added, file];
  return { level: "error", code: "room3d.duplicate-key", file: at, path, message: `steht schon in ${other}. Jeder Schlüssel gehört genau einer Datei` };
}

function composeRoom(id: string, paths: string[], files: Readonly<Record<string, unknown>>, issues: Issue[], extra: Origins): ComposedRoom | undefined {
  const [baseFile, ...rest] = paths as [string, ...string[]];
  const base = baseSchema.safeParse(files[baseFile]);
  if (!base.success) {
    issues.push(...base.error.issues.map((i) => fromZod(i, files[baseFile], baseFile)));
    return undefined;
  }
  if (base.data.id !== id) issues.push({ level: "error", code: "room3d.id-mismatch", file: baseFile, path: "id", message: `erwartet „${id}“ wie der Ordner, gefunden „${base.data.id}“` });
  /** Was in der Basis steht, kann aus einer Beigabe kommen. */
  const home = (entry: string, file: string) => (file === baseFile ? extra.get(entry) ?? file : file);
  const twice = base.data.assets.map((a) => a.id).filter((a, i, all) => all.indexOf(a) !== i);
  for (const a of twice) issues.push({ level: "error", code: "room3d.duplicate-key", file: home(`assets.${a}`, baseFile), path: "assets", message: `Asset „${a}“ steht zweimal in der Liste` });

  const { schemaVersion, frame, assets, doors = {}, passages, annex } = base.data;
  const sections = Object.fromEntries(SECTIONS.map((s) => [s, {}])) as Record<Section, Record<string, Record<string, unknown>>>;
  const origins = new Map([...extra].filter(([key]) => key.startsWith("assets.") || isInheritedKey(key)));
  const single: Single = {};
  const takeSingle = <K extends keyof Single>(file: string, key: K, own: (typeof single)[K]) => {
    if (own === undefined) return;
    if (single[key] !== undefined) { issues.push({ level: "error", code: "room3d.duplicate-key", file, path: key, message: `steht schon in ${origins.get(key)}. Ein Raum hat genau ein „${key}“` }); return; }
    single[key] = own;
    origins.set(key, file);
  };
  const takeSingles = (file: string, from: { [K in keyof Single]?: Single[K] | undefined }) => { takeSingle(file, "look", from.look); takeSingle(file, "mood", from.mood); takeSingle(file, "floor", from.floor); };
  const merge = (file: string, part: Partial<Record<Section, Record<string, object>>>) => {
    for (const section of SECTIONS) {
      for (const [name, value] of Object.entries(part[section] ?? {})) {
        // Hotspots wachsen feldweise zusammen, alles andere kommt als Ganzes aus genau einer Datei.
        const claims = section === "hotspots" ? Object.keys(value).map((field) => `${section}.${name}.${field}`) : [`${section}.${name}`];
        const taken = claims.filter((c) => origins.has(c));
        for (const c of taken) issues.push(takenTwice(c, file, origins.get(c)!, extra.get(`${section}.${name}`)));
        if (taken.length) continue;
        for (const c of claims) origins.set(c, home(`${section}.${name}`, file));
        sections[section][name] = Array.isArray(value) ? value as never : { ...sections[section][name], ...value };
      }
    }
  };
  issues.push(...misplaced(baseFile, base.data));
  merge(baseFile, base.data);
  takeSingles(baseFile, base.data);
  for (const file of rest) {
    const fragment = fragmentSchema.safeParse(files[file]);
    if (fragment.success) { issues.push(...misplaced(file, fragment.data)); merge(file, fragment.data); takeSingles(file, fragment.data); }
    else issues.push(...fragment.error.issues.map((i) => fromZod(i, files[file], file)));
  }
  for (const [name, h] of Object.entries(sections.hotspots)) {
    if (h.node !== undefined) continue;
    const file = [...origins].find(([k]) => k.startsWith(`hotspots.${name}.`))?.[1] ?? baseFile;
    issues.push({ level: "error", code: "room3d.hotspot-unknown", file, path: `hotspots.${name}`, message: `${baseFile} kennt diesen Hotspot nicht. ${suggest(name, Object.keys(base.data.hotspots ?? {}))}` });
    delete sections.hotspots[name];
  }
  const room = { schemaVersion, id, frame, assets, doors, passages, ...(annex && { annex }), ...sections, ...single } as unknown as Room3D;
  issues.push(...annexIssues(room, origins, baseFile), ...openIssues(room, baseFile));
  return { room, origins };
}
