// Die 3D-Seite einer Schicht (layer.ts): Dateien beider Spiele als eines, dazu Beigaben (`beigabe.json`). Der Ordner des
// Grundspiels bleibt, wie er ist, deshalb passt sein gebackenes Licht weiter (tools/licht/key.mjs). Regeln: docs/vertrag/schicht.md.
import type { ContentFiles } from "@engine/core/content/load.ts";
import { fromZod, type Issue } from "./issues.ts";
import { PALETTE_FILE } from "./palettes.ts";
import { baseSchema, fragmentSchema } from "./schema.ts";
import { SHARED } from "./stock.ts";
import { strict } from "./strict.ts";

type Files = Readonly<Record<string, unknown>>;
type Json = Record<string, unknown>;

/** Dinge, die eine Schicht in einen fertigen Raum stellt */
export const EXTRA = "beigabe.json";
/** Gemeinsame Dateien, die auf beiden Seiten stehen dürfen. Die Regeln der Schicht folgen auf die des Grundspiels, die letzte gewinnt. */
const JOINED = ["world3d/effekte/stimmungen.json", PALETTE_FILE];
/** Diese Dateien ändern das gebackene Licht nicht (`SILENT` in tools/licht/key.mjs). Ein Test vergleicht beide Listen. */
export const LAYER_FILES: readonly string[] = ["sounds.json", "cameras.json", "figuren.json", "effekte.json", "szenen.json"];
/** Was die Schicht dort hineinschreiben darf. Alles andere kann zum gebackenen Licht zählen. effekte.json und szenen.json prüft fileRules.ts. */
const SILENT_SECTIONS: Readonly<Record<string, readonly string[]>> = { "sounds.json": ["phases", "signals", "sounds"], "cameras.json": ["cameras"], "figuren.json": ["actors"] };
const shape = baseSchema.shape;
const extraSchema = strict({ schemaVersion: shape.schemaVersion, assets: shape.assets.optional(), hotspots: shape.hotspots, passages: shape.passages });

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

/** Hängt die Beigabe an die Basis im Speicher. */
function addExtra(issues: Issue[], file: string, base: unknown, json: unknown): { base: unknown; ids: string[] } {
  const { data, error: broken } = extraSchema.safeParse(json);
  if (!data) { issues.push(...broken.issues.map((i) => fromZod(i, json, file))); return { base, ids: [] }; }
  if (!isRecord(base) || !Array.isArray(base.assets)) return { base, ids: [] };
  const known = new Set(base.assets.map((a: unknown) => (isRecord(a) ? a.id : undefined))), assets = data.assets ?? [];
  for (const a of assets) if (known.has(a.id)) issues.push(error("room3d.duplicate-key", file, "steht schon in der base.json des Grundspiels", `assets.${a.id}`));
  const fresh = assets.filter((a) => !known.has(a.id)), section = (key: "hotspots" | "passages") => unite(issues, file, key, isRecord(base[key]) ? base[key] : {}, data[key] ?? {});
  return { base: { ...base, assets: [...base.assets, ...fresh], hotspots: section("hotspots"), passages: section("passages") }, ids: fresh.map((a) => a.id) };
}

/** `extras`: Raum → Assets, die eine Beigabe hineinstellt */
export type JoinedWorld = { files: Record<string, unknown>; issues: Issue[]; extras: Map<string, ReadonlySet<string>> };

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

/** Datei zu einem Raum des Grundspiels */
function intoRoom({ files, issues, extras }: JoinedWorld, folder: string, name: string, json: unknown): void {
  const file = `world3d/${folder}/${name}`, home = `world3d/${folder}/base.json`;
  if (name === EXTRA) {
    const added = addExtra(issues, file, files[home], json);
    files[home] = added.base;
    extras.set(folder, new Set(added.ids));
  } else if (LAYER_FILES.includes(name)) {
    issues.push(...litSections(file, name, json));
    files[file] = file in files ? joinFile(issues, file, files[file], json) : json;
  } else issues.push(error("game.base-light", file, `der Raum gehört dem Grundspiel, sein Licht ist gebacken. Eine Schicht darf dort nur ${[...LAYER_FILES, EXTRA].join(", ")} haben`));
}

/** Beide Seiten ohne den Vorrat (stock.ts), der kommt danach dazu. */
export function joinWorld(base: Files, own: Files): JoinedWorld {
  const joined: JoinedWorld = { files: { ...base }, issues: [], extras: new Map() };
  for (const [file, json] of Object.entries(own)) {
    const [, folder = "", name = ""] = file.split("/");
    if (SHARED.includes(folder) && file in base) joined.files[file] = joinShared(joined.issues, file, base[file], json);
    else if (!SHARED.includes(folder) && `world3d/${folder}/base.json` in base) intoRoom(joined, folder, name, json);
    else joined.files[file] = json;
  }
  return joined;
}

const partsOf = (json: unknown): Json => (isRecord(json) && isRecord(json.parts) ? json.parts : {});

/**
 * Jeder Kasten einer Beigabe hängt an einem Raumteil, das die Schicht in ihrer `room.json` anlegt. Das gilt erst ab `since`,
 * sonst stünde die Beigabe auch im Grundspiel. `world` und `content` sind die Dateien der Schicht allein.
 */
export function extraIssues(world: Files, content: ContentFiles): Issue[] {
  return Object.entries(world).filter(([file]) => file.endsWith(`/${EXTRA}`)).flatMap(([file, json]) => {
    const { data } = extraSchema.safeParse(json), room = file.split("/")[1]!, own = Object.keys(partsOf(content[`content/rooms/${room}/room.json`]));
    const wrong = (path: string, message: string) => error("room3d.extra-part", file, `${message}. Sonst stünde die Beigabe auch vor dem Kapitel im Raum`, path);
    return (data?.assets ?? []).flatMap(({ id, grey }) => (grey ?? [undefined]).flatMap((g, i) => {
      if (!g) return [wrong(`assets.${id}`, "braucht „grey“, und jeder Kasten ein „part“")];
      return g.part !== undefined && own.includes(g.part) ? [] : [wrong(`assets.${id}.grey[${i}].part`, `${g.part === undefined ? "fehlt" : `„${g.part}“ legt die Schicht nicht an`}, erwartet ein Raumteil aus „parts“ in room.json der Schicht`)];
    }));
  });
}

/** Ein gebautes Modell lässt sich noch nicht an das Raumteil seiner Beigabe binden, es stünde auch im Grundspiel. `built`: Assets mit GLB */
export const builtExtras = (extras: ReadonlyMap<string, ReadonlySet<string>>, built: { has(id: string): boolean }): Issue[] => [...extras].flatMap(([room, ids]) => [...ids].filter((id) => built.has(id)).map((id) =>
  error("room3d.extra-part", `world3d/${room}/${EXTRA}`, "ist gebaut, das Modell stünde ohne Bedingung im Raum. Eine Beigabe besteht heute nur aus Graukästen", `assets.${id}`)));
