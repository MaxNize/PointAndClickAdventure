// Prüft szenen.json aller Räume eines Spiels gegen den Inhalt (FA-E-41). Die Regeln stehen in docs/vertrag/szene.md.
import { contentGraph, type ContentGraph } from "@engine/core/content/graph.ts";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import type { BlockSpecs } from "../../../world/blockSpec.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import type { AssetNodes } from "../../../world/roomChecks.ts";
import { timingMarks } from "../../../world/timingChecks.ts";
import { curveAt, markFlag, type Curve, type Play, type PlayOf, type Scene, type Trigger } from "../../../world/sceneSchema.ts";
import { signalPlaces } from "../../../world/signalHome.ts";
import { checkCalm } from "./checkCalm.ts";
import { checkDoors, type Next } from "./checkDoors.ts";
import { checkGives } from "./checkGives.ts";
import { checkNever, type Self } from "./checkNever.ts";
import { checkEnds, checkLength, effectLists, effectSources, type Add } from "./checkTimes.ts";
import { flowsOf, type Flow } from "./flow.ts";
import { closedAtStart } from "./starts.ts";

type Rooms = ReadonlyMap<string, ComposedRoom>;
export type SceneCheckOptions = { blocks?: BlockSpecs; /** Asset oder Figur → Clips aus dem Bericht */ clips?: AssetNodes; /** Asset → Knoten, nur gebaute */ nodes?: AssetNodes; /** Ab welchem Flag jede Schicht gilt, die unterste zuerst (`readWorld`) */ sinces?: readonly string[] };
export type Ctx = SceneCheckOptions & { room: ComposedRoom["room"]; content: ContentIndex; graph: ContentGraph; closed: ReturnType<typeof closedAtStart>; add: Add; open: Add; /** Figuren, die hier vorkommen dürfen */ people: readonly string[] };

const known = (content: ContentIndex, id: string) => content.cutscenes.has(id) || content.dialogs.has(id);

function checkTrigger(when: Trigger, path: string, self: Self, flows: readonly Flow[], ctx: Ctx) {
  const { content, add, people } = ctx;
  if ("runs" in when && !known(content, when.runs)) {
    add("scene.unknown", `${path}.runs`, `Sequenz oder Gespräch „${when.runs}“ gibt es nicht. ${suggest(when.runs, [...content.cutscenes.keys(), ...content.dialogs.keys()])}`);
    return;
  }
  if (!("says" in when)) return checkNever(when, path, self, flows, ctx);
  const { says, nth = 1 } = when, most = Math.max(0, ...flows.map((f) => (f.loops ? Infinity : f.events.filter((e) => e.kind === "say" && e.name === says).length)));
  inRoom(says, `${path}.says`, ctx);
  if (people.includes(says) && most < nth) add("scene.speaker-missing", `${path}.nth`, `„${says}“ sagt in dieser Szene höchstens ${most} Sätze, verlangt ist der ${nth}.`);
}

/** Jede genannte Marke mit ihrer Fundstelle */
function namedMarks({ marks = {}, shots, look = {}, plays = [] }: Scene): { mark: string; path: string }[] {
  const out: { mark: string; path: string }[] = [], take = (path: string, mark?: string) => { if (mark !== undefined) out.push({ mark, path: `${path}.mark` }); };
  const curve = (path: string, c?: Curve) => { if (c) take(path, curveAt(c).mark); };
  for (const [name, m] of Object.entries(marks)) if (typeof m === "object" && "mark" in m) take(`marks.${name}`, m.mark);
  shots.forEach((s, i) => take(`shots[${i}]`, s.mark));
  curve("look.exposure", look.exposure); curve("look.letterbox", look.letterbox);
  plays.forEach((p, i) => {
    take(`plays[${i}]`, p.mark);
    if (p.do === "door") curve(`plays[${i}].open`, p.open);
    if (p.do === "figure") curve(`plays[${i}].turn`, p.turn);
    if (p.do === "own") for (const [name, c] of Object.entries(p.curves)) curve(`plays[${i}].curves.${name}`, c);
  });
  return out;
}

export function inRoom(who: string, path: string, { people, add }: Ctx) {
  if (!people.includes(who)) add("scene.figure-missing", path, `„${who}“ steht nicht in diesem Raum. ${suggest(who, people)}`);
}

/** Welche Clips es gibt, steht im Bericht der gebauten Figur. Fehlt er, prüft das niemand. */
function checkClips(who: string, clips: NonNullable<PlayOf<"figure">["clips"]>, path: string, { content, clips: reports, add }: Ctx) {
  const names = reports?.get(who === "player" ? content.game?.player ?? "" : who);
  if (names) for (const [i, [clip]] of clips.entries()) if (!names.includes(clip)) add("scene.target-missing", `${path}.clips[${i}]`, `„${who}“ hat keinen Clip „${clip}“. ${suggest(clip, names)}`);
}

const PLAYS: { [T in Play["do"]]?: (play: PlayOf<T>, path: string, ctx: Ctx) => void } = {
  door({ door }, path, { room, add }) {
    const doors = Object.values(room.doors).map((d) => d.asset);
    if (!doors.includes(door)) add("scene.target-missing", `${path}.door`, `Tür „${door}“ steht nicht unter „doors“ in base.json. ${suggest(door, doors)}`);
  },
  figure({ who, faces, clips = [] }, path, ctx) {
    inRoom(who, `${path}.who`, ctx);
    if (faces !== undefined) inRoom(faces, `${path}.faces`, ctx);
    checkClips(who, clips, path, ctx);
  },
  own({ block, curves, mark }, path, { room, blocks = {}, add }) {
    const here = Object.keys(blocks).filter((b) => blocks[b]!.room === room.id), spec = here.includes(block) ? blocks[block] : undefined;
    if (!spec) { add("scene.block-unknown", `${path}.block`, `Baustein „${block}“ ist für diesen Raum nicht angemeldet (blocks.ts des Spiels). ${suggest(block, here)}`); return; }
    for (const [name, curve] of Object.entries(curves)) {
      const limits = spec.curves[name], at = `${path}.curves.${name}`;
      if (!limits) { add("scene.curve-unknown", at, `Kurve kennt der Baustein „${block}“ nicht. ${suggest(name, Object.keys(spec.curves))}`); continue; }
      const wrong = curveAt(curve, mark).keys.find(([, v]) => v < limits.min || v > limits.max);
      if (wrong) add("scene.curve-range", at, `Wert ${wrong[1]} bei ${wrong[0]} s liegt außerhalb von ${limits.min} bis ${limits.max}`);
    }
  },
};

const INSTANT = ["setFlag", "clearFlag", "addItem", "removeItem", "face", "pickUp"];
const started = (e: Effect | undefined) => (e?.type === "startCutscene" ? e.cutscene : e?.type === "startDialog" ? e.dialog : undefined);
/** Was der Inhalt direkt nach dieser Szene tut: Raumwechsel (Ziel), die nächste Szene (ihr Name) oder nichts davon */
function followers(id: string, lists: readonly Effect[][], scenes: ReadonlySet<string>): Next[] {
  return lists.flatMap((list) => list.flatMap((e, i): Next[] => {
    if (started(e) !== id) return [];
    const next = list.slice(i + 1).find((n) => !INSTANT.includes(n.type)), scene = started(next);
    return [next?.type === "changeRoom" ? { room: next.room } : scene !== undefined && scenes.has(scene) ? { scene } : {}];
  }));
}

/** Verweise einer Szene. false: Es fehlt eine Marke oder Ansicht, dann rechnete alles Weitere mit Lücken. */
function checkNames(id: string, scene: Scene, flows: readonly Flow[], ctx: Ctx): boolean {
  const { room, add } = ctx, { marks = {}, shots, plays = [] } = scene, names = Object.keys(marks);
  for (const [name, m] of Object.entries(marks)) if (typeof m === "object" && "when" in m) checkTrigger(m.when, `marks.${name}.when`, { on: scene.on, id }, flows, ctx);
  const lost = namedMarks(scene).filter(({ mark }) => !names.includes(mark));
  for (const { mark, path } of lost) add("scene.mark-missing", path, `Marke „${mark}“ steht nicht unter „marks“. ${suggest(mark, names)}`);
  for (const [i, play] of plays.entries()) (PLAYS[play.do] as ((p: Play, path: string, ctx: Ctx) => void) | undefined)?.(play, `plays[${i}]`, ctx);
  const views = shots.flatMap(({ path }, i) => (typeof path === "string" && path !== "standard" && !room.cameras[path] ? [{ path, i }] : []));
  for (const { path, i } of views) add("scene.camera-missing", `shots[${i}].path`, `Ansicht „${path}“ steht nicht unter „cameras“. ${suggest(path, [...Object.keys(room.cameras), "standard"])}`);
  return lost.length + views.length === 0;
}

/** Sequenz oder Gespräch zur Szene fehlt */
function unknownScene(id: string, { on }: Scene, { content, add }: Ctx) {
  const [what, other, own] = on === "cutscene" ? ["Eine Sequenz", "dialog", content.cutscenes] : ["Ein Gespräch", "cutscene", content.dialogs];
  add("scene.unknown", "", `${what} „${id}“ gibt es nicht. ${known(content, id) ? `„on“ ist hier „${other}“` : suggest(id, own.keys())}`);
}

/**
 * Was mit eigener Szene startet, solange diese läuft. Ein Gespräch schließt beim Raumwechsel, und ein zweites Gespräch startet der
 * Kern darin nicht (session.ts, startDialog.ts).
 */
function nested({ on }: Scene, flows: readonly Flow[], content: ContentIndex, scenes: ReadonlySet<string>): Set<string> {
  const during = flows.flatMap(({ events }) => { const left = on === "dialog" ? events.findIndex((e) => e.kind === "room") : -1; return left < 0 ? events : events.slice(0, left); });
  return new Set(during.filter((e) => e.kind === "run" && scenes.has(e.name) && (on === "cutscene" || content.cutscenes.has(e.name))).map((e) => e.name));
}

function checkScene(id: string, scene: Scene, ctx: Ctx, scenes: ReadonlySet<string>, lists: readonly Effect[][]) {
  const { content, room, add } = ctx, sequence = scene.on === "cutscene";
  if (!(sequence ? content.cutscenes : content.dialogs).has(id)) return unknownScene(id, scene, ctx);
  const flows = flowsOf(content, scene.on, id), next = followers(id, lists, scenes);
  for (const name of nested(scene, flows, content, scenes)) add("scene.nested", "", `${sequence ? "die Sequenz" : "das Gespräch"} startet „${name}“, und das hat eine eigene Szene. Es läuft immer nur eine: nacheinander starten oder eine der beiden weglassen`);
  if (!checkNames(id, scene, flows, ctx)) return;
  checkLength(scene, room, flows, add);
  // Am Ende zählt nur, was in dem Kapitel gelten kann, in dem die Szene startet.
  const closed = ctx.closed(scene.on, id), ends = closed.length ? flowsOf(content, scene.on, id, closed) : flows;
  checkEnds(scene, room.id, content, ends, next.some((n) => n.room !== undefined), add);
  checkDoors(scene, room, ends, next, add);
  checkCalm(scene, room, flows, next.length === 0 || next.some((n) => n.room === undefined && n.scene === undefined), add);
}

/** Alle Flags `szene.<id>.<marke>`, die ein Raum liest, mit Fundstelle */
function markFlags(value: unknown, path = ""): { flag: string; path: string }[] {
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => (k === "flag" && typeof v === "string" && /^szene\.[^.]+\./.test(v) ? [{ flag: v, path }] : markFlags(v, Array.isArray(value) ? `${path}[${k}]` : `${path}${path && "."}${k}`)));
}

/** Datei und Stelle zu einem Pfad im zusammengesetzten Raum. `origins` kennt „abschnitt.name“ und Einzelnes wie `floor`. */
function homeOf({ room, origins }: ComposedRoom, path: string, file: string): { file: string; path: string } {
  const [section, name] = path.split(/[.[]/, 2), signal = section === "signals" ? room.signals[name!] : undefined, own = { file: origins.get(`${section}.${name}`) ?? origins.get(section!) ?? file, path };
  const place = signal && signalPlaces(origins, name!, signal.when, own.file).find(({ at }) => path.startsWith(at));
  return place ? { file: place.file, path: place.path + path.slice(place.at.length) } : own;
}

export function checkScenes(rooms: Rooms, content: ContentIndex, options: SceneCheckOptions = {}): Issue[] {
  const issues: Issue[] = [], all = [...rooms.values()].flatMap(({ room }) => Object.entries(room.scenes)), scenes = new Set(all.map(([id]) => id));
  const flags = all.flatMap(([id, s]) => Object.keys(s.marks ?? {}).map((m) => markFlag(id, m))).concat([...rooms.values()].flatMap(({ room }) => timingMarks(room))), lists = effectLists(effectSources(content));
  const graph = contentGraph(content), closed = closedAtStart(content, options.sinces);
  for (const [id, { room, origins }] of rooms) {
    const def = content.rooms.get(id)?.def, file = `world3d/${id}/szenen.json`;
    if (!def) continue; // meldet room3d.room-unknown
    const to = (level: Issue["level"], prefix = ""): Add => (code, path, message) => void issues.push({ level, code, file, path: [prefix, path].filter(Boolean).join("."), message });
    const ctx: Ctx = { ...options, room, content, graph, closed, add: to("error"), open: to("open"), people: ["player", ...(def.characters ?? []).map((c) => c.character)] };
    for (const [name, scene] of Object.entries(room.scenes)) checkScene(name, scene, { ...ctx, add: to("error", `scenes.${name}`), open: to("open", `scenes.${name}`) }, scenes, lists);
    checkGives(ctx);
    for (const { flag, path } of markFlags(room)) if (!flags.includes(flag)) issues.push({ level: "error", code: "scene.mark-missing", ...homeOf({ room, origins }, path, file), message: `die Marke zum Flag „${flag}“ gibt es in keiner Szene. ${suggest(flag, flags)}` });
  }
  return issues;
}
