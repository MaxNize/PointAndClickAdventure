// Setzt world3d/<raum>/base.json und alle Fragmente daneben zu einem Raum zusammen. Reine Funktion: Der Browser liefert
// die Dateien über worldFiles.ts, Node über tools/world3d/readWorld.mjs. Nichts wird überschrieben, Doppeltes ist ein Fehler.
import { annexIssues } from "./annexIssues.ts";
import { openIssues } from "./openIssues.ts";
import { fromZod, suggest, type Issue } from "./issues.ts";
import { baseSchema, fragmentSchema, SECTIONS, type Look, type Room3D, type Section } from "./schema.ts";

/** Aus welcher Datei ein Eintrag stammt, Schlüssel `abschnitt.name`, bei Hotspots `hotspots.name.feld`. */
export type Origins = ReadonlyMap<string, string>;
export type ComposedRoom = { room: Room3D; origins: Origins };
export type Composed = { rooms: Map<string, ComposedRoom>; issues: Issue[] };

const BASE = "base.json";
/** Ordner unter world3d/, die keine Räume sind. Figuren und ihr dunkles Aussehen haben eigene Formate (characterRig.ts, nightLook.ts), `effekte` gilt für das ganze Spiel (effects.ts). */
const NOT_ROOMS = ["figuren", "figurenlook", "effekte"];
/** Diese Datei zählt nicht zum Licht eines Raums (tools/licht/key.mjs). Deshalb darf darin nichts stehen, was es ändert. */
const EFFECTS = "effekte.json", EFFECT_DRIVES = ["mood", "change", "liquid"], EFFECT_KEYS = ["schemaVersion", "mood", "changes", "liquids", "signals", "emitters"];

/** `files`: Pfad ab Projektwurzel (`world3d/werkstatt/base.json`) → geparstes JSON. */
export function composeRooms(files: Readonly<Record<string, unknown>>): Composed {
  const rooms = new Map<string, ComposedRoom>();
  const issues: Issue[] = [];
  const folders = Map.groupBy(Object.keys(files).sort(), (f) => f.split("/")[1] ?? "");
  for (const [id, paths] of folders) {
    if (NOT_ROOMS.includes(id)) continue;
    const base = `world3d/${id}/${BASE}`;
    if (!paths.includes(base)) {
      const known = [...folders.keys()].filter((f) => folders.get(f)!.includes(`world3d/${f}/${BASE}`));
      issues.push({ level: "error", code: "room3d.base-missing", file: paths[0]!, message: `im Ordner „${id}“ fehlt ${BASE}. Falscher Raumname? ${suggest(id, known)}` });
      continue;
    }
    const composed = composeRoom(id, [base, ...paths.filter((p) => p !== base)], files, issues);
    if (composed) rooms.set(id, composed);
  }
  return { rooms, issues };
}

function composeRoom(id: string, paths: string[], files: Readonly<Record<string, unknown>>, issues: Issue[]): ComposedRoom | undefined {
  const [baseFile, ...rest] = paths as [string, ...string[]];
  const base = baseSchema.safeParse(files[baseFile]);
  if (!base.success) {
    issues.push(...base.error.issues.map((i) => fromZod(i, files[baseFile], baseFile)));
    return undefined;
  }
  if (base.data.id !== id) issues.push({ level: "error", code: "room3d.id-mismatch", file: baseFile, path: "id", message: `erwartet „${id}“ wie der Ordner, gefunden „${base.data.id}“` });
  const twice = base.data.assets.map((a) => a.id).filter((a, i, all) => all.indexOf(a) !== i);
  for (const a of twice) issues.push({ level: "error", code: "room3d.duplicate-key", file: baseFile, path: "assets", message: `Asset „${a}“ steht zweimal in der Liste` });

  const { schemaVersion, frame, assets, doors = {}, passages, annex } = base.data;
  const sections = Object.fromEntries(SECTIONS.map((s) => [s, {}])) as Record<Section, Record<string, Record<string, unknown>>>;
  const origins = new Map<string, string>();
  const single: { look?: Look; mood?: string } = {};
  const takeSingle = <K extends "look" | "mood">(file: string, key: K, own: (typeof single)[K]) => {
    if (own === undefined) return;
    if (single[key] !== undefined) { issues.push({ level: "error", code: "room3d.duplicate-key", file, path: key, message: `steht schon in ${origins.get(key)}. Ein Raum hat genau ein „${key}“` }); return; }
    single[key] = own;
    origins.set(key, file);
  };
  const takeSingles = (file: string, from: typeof single | { look?: Look | undefined; mood?: string | undefined }) => { takeSingle(file, "look", from.look); takeSingle(file, "mood", from.mood); };
  const merge = (file: string, part: Partial<Record<Section, Record<string, object>>>) => {
    for (const section of SECTIONS) {
      for (const [name, value] of Object.entries(part[section] ?? {})) {
        // Hotspots wachsen feldweise zusammen, alles andere kommt als Ganzes aus genau einer Datei.
        const claims = section === "hotspots" ? Object.keys(value).map((field) => `${section}.${name}.${field}`) : [`${section}.${name}`];
        const taken = claims.filter((c) => origins.has(c));
        for (const c of taken) issues.push({ level: "error", code: "room3d.duplicate-key", file, path: c, message: `steht schon in ${origins.get(c)}. Jeder Schlüssel gehört genau einer Datei` });
        if (taken.length) continue;
        for (const c of claims) origins.set(c, file);
        sections[section][name] = { ...sections[section][name], ...value };
      }
    }
  };
  merge(baseFile, base.data);
  takeSingles(baseFile, base.data);
  for (const file of rest) {
    const fragment = fragmentSchema.safeParse(files[file]);
    if (fragment.success) { if (file.endsWith(`/${EFFECTS}`)) issues.push(...foreign(file, fragment.data)); merge(file, fragment.data); takeSingles(file, fragment.data); }
    else issues.push(...fragment.error.issues.map((i) => fromZod(i, files[file], file)));
  }
  for (const [name, h] of Object.entries(sections.hotspots)) {
    if (h.node !== undefined) continue;
    const file = [...origins].find(([k]) => k.startsWith(`hotspots.${name}.`))?.[1] ?? baseFile;
    issues.push({ level: "error", code: "room3d.hotspot-unknown", file, path: `hotspots.${name}`, message: `${baseFile} kennt diesen Hotspot nicht. ${suggest(name, Object.keys(base.data.hotspots ?? {}))}` });
    delete sections.hotspots[name];
  }
  const room = { schemaVersion, id, frame, assets, doors, passages, ...(annex && { annex }), ...sections, ...single } as Room3D;
  issues.push(...annexIssues(room, origins, baseFile), ...openIssues(room, baseFile));
  return { room, origins };
}

/** Was in effekte.json steht, aber dort nicht hingehört */
function foreign(file: string, part: { signals?: Record<string, { drives: { do: string; emitter?: string }[] }> | undefined; emitters?: Record<string, { effect: string }> | undefined }): Issue[] {
  const add = (path: string, message: string): Issue => ({ level: "error", code: "room3d.effects-only", file, path, message: `${message}. Sonst passte das gerechnete Licht nicht mehr zum Raum, ohne dass es auffällt` });
  return [
    ...Object.keys(part).filter((k) => !EFFECT_KEYS.includes(k)).map((k) => add(k, `gehört in eine andere Datei des Raums, hier stehen nur ${EFFECT_KEYS.slice(1).join(", ")}`)),
    // Heiße Luft leuchtet nicht. Jeder andere Emitter kann eine Lampe mitbringen.
    ...Object.entries(part.emitters ?? {}).flatMap(([name, e]) => (e.effect === "heat" ? [] : [add(`emitters.${name}.effect`, `„${e.effect}“ gehört nach emitters.json, hier geht nur heat`)])),
    ...Object.entries(part.signals ?? {}).flatMap(([name, s]) => s.drives.flatMap((d, i) => (d.do !== "emit" || part.emitters?.[d.emitter!] ? [] : [add(`signals.${name}.drives[${i}].emitter`, `„${d.emitter}“ steht nicht unter „emitters“ dieser Datei`)]))),
    ...Object.entries(part.signals ?? {}).flatMap(([name, s]) => s.drives.flatMap((d, i) => (EFFECT_DRIVES.includes(d.do) || d.do === "emit" ? [] : [add(`signals.${name}.drives[${i}].do`, `„${d.do}“ gehört in eine andere Datei des Raums, hier gehen nur ${EFFECT_DRIVES.join(", ")} und emit für heat`)]))),
  ];
}
