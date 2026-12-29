// Die 3D-Seite einer Schicht (layer.ts): Dateien aller Ebenen als eines, dazu Beigaben (`beigabe.json`). Der Ordner des
// Grundspiels bleibt, wie er ist, deshalb passt sein gebackenes Licht weiter (tools/licht/key.mjs). Regeln: docs/vertrag/schicht.md.
import { EXTRA, extraSchema } from "./extraChecks.ts";
import { fromZod, type Issue } from "./issues.ts";
import { applyInherited, INHERITED_FILE, takeInherited, type LayerInfo } from "./layerSignals.ts";
import { PALETTE_FILE } from "./palettes.ts";
import type { Origins } from "./room3d.ts";
import { fragmentSchema } from "./schema.ts";
import { SHARED } from "./stock.ts";

type Files = Readonly<Record<string, unknown>>;
type Json = Record<string, unknown>;

/** Gemeinsame Dateien, die auf beiden Seiten stehen dürfen. Die Regeln der Schicht folgen auf die des Grundspiels, die letzte gewinnt. */
const JOINED = ["world3d/effekte/stimmungen.json", PALETTE_FILE];
/** Diese Dateien ändern das gebackene Licht nicht (`SILENT` in tools/licht/key.mjs). Ein Test vergleicht beide Listen. */
export const LAYER_FILES: readonly string[] = ["sounds.json", "cameras.json", "figuren.json", "effekte.json", "szenen.json"];
/** Was die Schicht dort hineinschreiben darf. Alles andere kann zum gebackenen Licht zählen. effekte.json und szenen.json prüft fileRules.ts. */
const SILENT_SECTIONS: Readonly<Record<string, readonly string[]>> = { "sounds.json": ["phases", "signals", "sounds"], "cameras.json": ["cameras"], "figuren.json": ["actors"] };

const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const error = (code: string, file: string, message: string, path?: string): Issue => ({ level: "error", code, file, message, ...(path && { path }) });
const TWICE = "steht schon im Grundspiel, in der gleichnamigen Datei. Jeder Schlüssel gehört genau einer Seite";

/** Vereinigt zwei Abschnitte mit benannten Einträgen. */
function unite(issues: Issue[], file: string, section: string, base: Json, own: Json): Json {
  for (const name of Object.keys(own)) if (name in base) issues.push(error("room3d.duplicate-key", file, TWICE, `${section}.${name}`));
  return { ...own, ...base };
}

/** Steht je Raum höchstens einmal, die Teile gehören zusammen */
const WHOLE = ["floor", "look"];
/** Ein Abschnitt, den beide Seiten nennen. Listen (`rules`) stehen hintereinander, Einträge werden vereinigt. */
function joinSection(issues: Issue[], file: string, key: string, base: unknown, own: unknown): unknown {
  if (Array.isArray(base) && Array.isArray(own)) return [...base, ...own];
  if (isRecord(base) && isRecord(own) && !WHOLE.includes(key)) return unite(issues, file, key, base, own);
  issues.push(error("room3d.duplicate-key", file, TWICE, key));
  return base;
}

/** Gleichnamige Datei auf beiden Seiten, Abschnitt für Abschnitt. Was kein Objekt ist, meldet danach das Schema. */
function joinFile(issues: Issue[], file: string, base: unknown, own: unknown): unknown {
  if (!isRecord(base) || !isRecord(own)) return isRecord(base) ? own : base;
  const twice = Object.keys(own).filter((key) => key !== "schemaVersion" && key in base);
  return { ...own, ...base, ...Object.fromEntries(twice.map((key) => [key, joinSection(issues, file, key, base[key], own[key])])) };
}

/** Abschnitte mit benannten Einträgen, die eine Beigabe neben `assets` haben kann */
const EXTRA_SECTIONS = ["hotspots", "passages", "motions", "parts"] as const;
/** Hängt die Beigabe an die Basis im Speicher. Was dem Grundspiel gehört und was ihr, prüft extraChecks.ts vorher. */
function addExtra(issues: Issue[], file: string, base: unknown, json: unknown): { base: unknown; ids: string[]; origins: Origins } {
  const { data, error: broken } = extraSchema.safeParse(json);
  if (!data) { issues.push(...broken.issues.map((i) => fromZod(i, json, file))); return { base, ids: [], origins: new Map() }; }
  if (!isRecord(base) || !Array.isArray(base.assets)) return { base, ids: [], origins: new Map() };
  const known = new Set(base.assets.map((a: unknown) => (isRecord(a) ? a.id : undefined))), assets = data.assets ?? [];
  for (const a of assets) if (known.has(a.id)) issues.push(error("room3d.duplicate-key", file, "steht schon in der base.json oder einer Beigabe des Grundspiels", `assets.${a.id}`));
  const fresh = assets.filter((a) => !known.has(a.id)), below = (key: (typeof EXTRA_SECTIONS)[number]) => (isRecord(base[key]) ? base[key] : {});
  const names = [...fresh.map((a) => `assets.${a.id}`), ...EXTRA_SECTIONS.flatMap((key) => Object.keys(data[key] ?? {}).filter((name) => !(name in below(key))).map((name) => `${key}.${name}`))];
  return { base: { ...base, assets: [...base.assets, ...fresh], ...Object.fromEntries(EXTRA_SECTIONS.map((key) => [key, unite(issues, file, key, below(key), data[key] ?? {})])) }, ids: fresh.map((a) => a.id), origins: new Map(names.map((name) => [name, file])) };
}

/** `extras`: Raum → Assets, die eine Beigabe hineinstellt. `origins`: Raum → alles, was sie an die Basis hängt, für `composeRooms` */
export type JoinedWorld = { files: Record<string, unknown>; issues: Issue[]; extras: Map<string, ReadonlySet<string>>; origins: Map<string, Origins> };

/** Datei aus einem gemeinsamen Ordner (stock.ts), die es auf beiden Seiten gibt */
function joinShared(issues: Issue[], file: string, base: unknown, own: unknown): unknown {
  if (JOINED.includes(file)) return joinFile(issues, file, base, own);
  issues.push(error("layer.file-duplicate", file, "gibt es schon im Grundspiel. Lösch sie in der Schicht, sie benutzt die Datei des Grundspiels mit"));
  return base;
}

/** Lampen und andere Abschnitte, die nicht in diese Datei gehören. Das Licht des Grundspiels wüsste nichts von ihnen. */
function litSections(file: string, name: string, json: unknown): Issue[] {
  const allowed = SILENT_SECTIONS[name];
  if (!allowed || !isRecord(json)) return [];
  const wrong = (path: string) => error("game.base-light", file, `der Raum gehört dem Grundspiel, sein Licht ist gebacken. In einer Schicht stehen hier nur ${allowed.join(", ")}${name === "sounds.json" ? ", und Signale schalten nur Klänge" : ""}`, path);
  const sections = Object.keys(json).filter((key) => key !== "schemaVersion" && key in fragmentSchema.shape && !allowed.includes(key));
  // `show` macht einen Knoten beweglich, das Backen ließe ihn aus (tools/licht/scene.ts).
  const signals = allowed.includes("signals") && isRecord(json.signals) ? Object.entries(json.signals) : [];
  const drives = signals.flatMap(([key, s]) => (isRecord(s) && Array.isArray(s.drives) ? s.drives : []).flatMap((d: unknown, i) => (isRecord(d) && d.do !== "sound" ? [`signals.${key}.drives[${i}].do`] : [])));
  return [...sections, ...drives].map(wrong);
}

/** Trägt nach, woher Einträge eines Raums kommen. Was schon dasteht, bleibt. */
const addOrigins = (origins: JoinedWorld["origins"], room: string, more: Origins) => void (more.size && origins.set(room, new Map([...(origins.get(room) ?? []), ...more])));

/** Datei zu einem Raum des Grundspiels */
function intoRoom({ files, issues, extras, origins }: JoinedWorld, folder: string, name: string, json: unknown): void {
  const file = `world3d/${folder}/${name}`, home = `world3d/${folder}/base.json`;
  if (name === EXTRA) {
    const added = addExtra(issues, file, files[home], json);
    files[home] = added.base;
    extras.set(folder, new Set(added.ids));
    origins.set(folder, added.origins);
  } else if (LAYER_FILES.includes(name)) {
    issues.push(...litSections(file, name, json));
    files[file] = file in files ? joinFile(issues, file, files[file], json) : json;
  } else issues.push(error("game.base-light", file, `der Raum gehört dem Grundspiel, sein Licht ist gebacken. Eine Schicht darf dort nur ${[...LAYER_FILES, EXTRA].join(", ")} haben`));
}

/** Alle Ebenen, die unterste zuerst: Was bis dahin zusammenkam, ist für die nächste das Grundspiel. Auch die Beigaben wachsen zusammen.
 *  `infos`: je Schicht über der untersten ab welchem Flag sie gilt, in derselben Reihenfolge */
export function joinWorlds([bottom = {}, ...layers]: readonly Files[], infos: readonly LayerInfo[] = []): JoinedWorld {
  return layers.reduce<JoinedWorld>((under, own, i) => {
    const { files, issues, extras, origins } = joinWorld(under.files, own, infos[i]);
    for (const [room, ids] of under.extras) extras.set(room, new Set([...ids, ...(extras.get(room) ?? [])]));
    for (const [room, names] of under.origins) origins.set(room, new Map([...names, ...(origins.get(room) ?? [])]));
    return { files, issues: [...under.issues, ...issues], extras, origins };
  }, { files: { ...bottom }, issues: [], extras: new Map(), origins: new Map() });
}

/** Zwei Ebenen ohne den Vorrat (stock.ts), der kommt danach dazu. Ohne `info` gilt keine neue Bedingung für geerbte Signale. */
export function joinWorld(base: Files, own: Files, info: LayerInfo = {}): JoinedWorld {
  const joined: JoinedWorld = { files: { ...base }, issues: [], extras: new Map(), origins: new Map() }, inherited = new Map<string, unknown>();
  const withoutInherited = (room: string, name: string, json: unknown): unknown => {
    const taken = name === INHERITED_FILE ? takeInherited(json) : { rest: json };
    if ("inherited" in taken) inherited.set(room, taken.inherited);
    return taken.rest;
  };
  for (const [file, json] of Object.entries(own)) {
    const [, folder = "", name = ""] = file.split("/");
    if (SHARED.includes(folder) && file in base) joined.files[file] = joinShared(joined.issues, file, base[file], json);
    else if (!SHARED.includes(folder) && `world3d/${folder}/base.json` in base) intoRoom(joined, folder, name, withoutInherited(folder, name, json));
    else joined.files[file] = json;
  }
  // Erst wenn alle Dateien da sind: Ein geerbtes Signal kann in jeder Datei des Raums stehen.
  for (const [room, signals] of inherited) {
    const { files, issues, origins } = applyInherited(room, signals, base, joined.files, info);
    Object.assign(joined.files, files);
    joined.issues.push(...issues);
    addOrigins(joined.origins, room, origins);
  }
  return joined;
}
