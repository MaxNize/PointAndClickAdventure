// Regeln einer Beigabe (`beigabe.json`): Sie stellt Dinge eines Kapitels in einen fertigen Raum des Grundspiels. Dort ändert sie
// nichts, und vor dem Kapitel ist sie nicht zu sehen. Geprüft wird die Datei der Schicht allein, denn nach dem Zusammenführen
// (layerWorld.ts) weiß niemand mehr, was wem gehört. Regeln: docs/vertrag/schicht.md.
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { z } from "zod";
import type { Issue } from "./issues.ts";
import type { AssetNodes } from "./roomChecks.ts";
import { baseSchema, type Drive } from "./schema.ts";
import { strict } from "./strict.ts";

type Files = Readonly<Record<string, unknown>>;
type Json = Record<string, unknown>;

/** Dinge, die eine Schicht in einen fertigen Raum stellt */
export const EXTRA = "beigabe.json";
/** Antriebe, die nur das eigene Modell oder einen Klang ändern. Alle anderen gehören nach effekte.json oder brauchen Licht im Raum. */
const DRIVES: readonly Drive["do"][] = ["show", "pose", "motion", "clip", "glow", "sound"];

const shape = baseSchema.shape;
const parts = shape.parts.superRefine((all, ctx) => {
  for (const [name, { drives }] of Object.entries(all ?? {})) drives.forEach((d, i) => {
    if (!DRIVES.includes(d.do)) ctx.addIssue({ code: "custom", path: [name, "drives", i, "do"], message: `„${d.do}“ gibt es in einer Beigabe nicht, erlaubt: ${DRIVES.join(", ")}` });
  });
});
const motions = shape.motions.superRefine((all, ctx) => {
  for (const [name, m] of Object.entries(all ?? {})) if ("phase" in m && m.phase !== undefined)
    ctx.addIssue({ code: "custom", path: [name, "phase"], message: "Phasen gibt es in einer Beigabe nicht, damit auch kein „cycle“. Nimm „pose“, „gauge“, „sway“ oder „spin“ mit „upSec“ und „downSec“" });
});
export const extraSchema = strict({ schemaVersion: shape.schemaVersion, assets: shape.assets.optional(), hotspots: shape.hotspots, passages: shape.passages, motions, parts });

type Extra = { file: string; room: string; data: z.infer<typeof extraSchema> };
/** Alle gültigen Beigaben. Eine ungültige meldet `joinWorld`. */
const extrasIn = (world: Files): Extra[] => Object.entries(world).filter(([file]) => file.endsWith(`/${EXTRA}`)).flatMap(([file, json]) => {
  const { data } = extraSchema.safeParse(json);
  return data ? [{ file, room: file.split("/")[1]!, data }] : [];
});

const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
/** Namen eines Abschnitts in einer ungeprüften Datei */
const namesIn = (json: unknown, section: string): string[] => (isRecord(json) && isRecord(json[section]) ? Object.keys(json[section]) : []);
const drivesOf = ({ data }: Extra) => Object.entries(data.parts ?? {}).flatMap(([name, { drives }]) => drives.map((drive, i) => ({ drive, path: `parts.${name}.drives[${i}]` })));

const error = (code: string, file: string, path: string, message: string): Issue => ({ level: "error", code, file, path, message });
const early = (file: string, path: string, message: string) => error("room3d.extra-part", file, path, `${message}. Sonst stünde die Beigabe auch vor dem Kapitel im Raum`);
const foreign = (file: string, path: string, message: string) => error("room3d.extra-node", file, path, `${message}. Eine Beigabe ändert nur, was sie selbst mitbringt`);

/** Jeder Kasten hängt an einem Raumteil der Schicht. `own`: Raumteile, die sie anlegt */
const greyIssues = ({ file, data }: Extra, own: readonly string[]): Issue[] => (data.assets ?? []).flatMap(({ id, grey }) => (grey ?? [undefined]).flatMap((g, i) => {
  if (!g) return [early(file, `assets.${id}`, "braucht „grey“, und jeder Kasten ein „part“, auch wenn es ein Modell gibt")];
  return g.part !== undefined && own.includes(g.part) ? [] : [early(file, `assets.${id}.grey[${i}].part`, `${g.part === undefined ? "fehlt" : `„${g.part}“ legt die Schicht nicht an`}, erwartet ein Raumteil aus „parts“ in room.json der Schicht`)];
}));

/** Worauf ein Antrieb zeigt. Ein fremder Klang ohne eigenen Antrieb verstummte im Grundspiel, eine fremde Bewegung bliebe dort stehen. */
function targetOf(drive: Drive): { field: string; section: "motions" | "assets" | "sounds"; name: string } | undefined {
  if (drive.do === "pose" || drive.do === "motion") return { field: "motion", section: "motions", name: drive.motion };
  if (drive.do === "clip") return { field: "asset", section: "assets", name: drive.asset };
  return drive.do === "sound" ? { field: "sound", section: "sounds", name: drive.sound } : undefined;
}

/** Bewegungen und Clips stehen in derselben Beigabe, Klänge in `sounds.json` der Schicht. */
function targetIssues(extra: Extra, sounds: readonly string[]): Issue[] {
  const { file, data } = extra, own = { motions: Object.keys(data.motions ?? {}), assets: (data.assets ?? []).map((a) => a.id), sounds };
  const home = { motions: "„motions“ dieser Datei", assets: "„assets“ dieser Datei", sounds: "sounds.json der Schicht" };
  return [
    ...drivesOf(extra).flatMap(({ drive, path }) => {
      const to = targetOf(drive);
      return !to || own[to.section].includes(to.name) ? [] : [foreign(file, `${path}.${to.field}`, `„${to.name}“ steht nicht in ${home[to.section]}`)];
    }),
    ...Object.entries(data.motions ?? {}).flatMap(([name, m]) => (m.type === "geared" && !own.motions.includes(m.from) ? [foreign(file, `motions.${name}.from`, `„${m.from}“ steht nicht in ${home.motions}`)] : [])),
  ];
}

/**
 * Was sich ohne Modelle prüfen lässt: Alles hängt an Raumteilen, die die Schicht in ihrer `room.json` anlegt, denn die gelten erst
 * ab `since`, und die Antriebe zeigen nur auf Eigenes. `world` und `content` sind die Dateien der Schicht allein. `below`: Inhalt der
 * Spiele darunter. Ein geerbtes Raumteil darf die Schicht umschalten, aber nichts daran hängen: Vorher gälte es ja auch.
 */
export function extraIssues(world: Files, content: ContentFiles, below: ContentFiles): Issue[] {
  return extrasIn(world).flatMap((extra) => {
    const { file, room, data } = extra, def = `content/rooms/${room}/room.json`, inherited = namesIn(below[def], "parts"), own = namesIn(content[def], "parts").filter((p) => !inherited.includes(p));
    const loose = Object.keys(data.parts ?? {}).filter((p) => !own.includes(p)).map((p) => early(file, `parts.${p}`, "legt die Schicht nicht an, erwartet ein Raumteil aus „parts“ in ihrer room.json"));
    return [...greyIssues(extra, own), ...loose, ...targetIssues(extra, namesIn(world[`world3d/${room}/sounds.json`], "sounds"))];
  });
}

/** Knoten einer GLB, wie sie in der Datei stehen */
export type GlbTree = { nodes?: { name?: string; mesh?: number; children?: number[] }[]; scenes?: { nodes?: number[] }[] };
/** `nodes`: Knotennamen je gebautem Asset, `tree`: Inhalt seiner GLB, ohne Ergebnis fehlt die Datei */
export type Models = { nodes: AssetNodes; tree(asset: string): GlbTree | undefined };

/** Jedes sichtbare Netz liegt unter einem `part:`, und jedes `part:` schaltet ein Raumteil mit `show`. */
function treeIssues({ file }: Extra, asset: string, { nodes = [], scenes = [] }: GlbTree, shown: ReadonlySet<string>): Issue[] {
  const loose: string[] = [], still: string[] = [];
  const visit = (index: number, inPart: boolean): void => {
    const { name = `Knoten ${index}`, mesh, children = [] } = nodes[index]!;
    if (name.startsWith("hotspot:")) return; // Klickkörper werden nie gezeichnet.
    const isPart = name.startsWith("part:"), covered = inPart || isPart;
    if (isPart && !shown.has(name)) still.push(name);
    if (mesh !== undefined && !covered) loose.push(name);
    for (const c of children) visit(c, covered);
  };
  for (const root of scenes[0]?.nodes ?? []) visit(root, false);
  return [
    ...(loose.length ? [early(file, `assets.${asset}`, `im Modell liegen Netze unter keinem Knoten „part:…“: ${loose.slice(0, 3).join(", ")}${loose.length > 3 ? ` und ${loose.length - 3} weitere` : ""}`)] : []),
    ...still.map((name) => early(file, `assets.${asset}`, `den Knoten „${name}“ schaltet kein Raumteil, erwartet unter „parts“ ein { "do": "show", "node": "${name}" }`)),
  ];
}

/** Knoten, die eine Beigabe schaltet, bewegt oder leuchten lässt */
const touched = (extra: Extra) => [
  ...drivesOf(extra).flatMap(({ drive, path }) => (drive.do === "show" || drive.do === "glow" ? [{ node: drive.node, path: `${path}.node` }] : [])),
  ...Object.entries(extra.data.motions ?? {}).map(([name, { node }]) => ({ node, path: `motions.${name}.node` })),
];

/** Was erst die gebauten Modelle zeigen. `own`: 3D-Dateien der Schicht allein, `joined`: mit denen des Grundspiels. Knoten, die es nirgends gibt, meldet roomChecks.ts. */
export function extraModelIssues(own: Files, joined: Files, { nodes, tree }: Models): Issue[] {
  return extrasIn(own).flatMap((extra) => {
    const { file, room, data } = extra, mine = (data.assets ?? []).map((a) => a.id), base = joined[`world3d/${room}/base.json`];
    const all = isRecord(base) && Array.isArray(base.assets) ? base.assets.map((a: unknown) => (isRecord(a) ? String(a.id) : "")) : [];
    const has = (node: string) => (id: string) => nodes.get(id)?.includes(node) ?? false;
    const taken = touched(extra).flatMap(({ node, path }) => {
      const owner = mine.some(has(node)) ? undefined : all.find(has(node));
      return owner === undefined ? [] : [foreign(file, path, `„${node}“ gehört zu „${owner}“`)];
    });
    const shown = new Set(drivesOf(extra).flatMap(({ drive }) => (drive.do === "show" ? [drive.node] : [])));
    return [...taken, ...mine.filter((id) => nodes.has(id)).flatMap((id) => {
      const glb = tree(id);
      return glb ? treeIssues(extra, id, glb, shown) : [error("room3d.report-invalid", `assets-out/${id}.glb`, "", "fehlt, es gibt nur den Bericht. Neu bauen mit „npm run assets“")];
    })];
  });
}
