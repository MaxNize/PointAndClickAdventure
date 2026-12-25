// Prüft szenen.json aller Räume eines Spiels gegen den Inhalt (FA-E-41). Die Regeln stehen in docs/vertrag/szene.md.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import type { BlockSpecs } from "../../../world/blockSpec.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import type { AssetNodes } from "../../../world/roomChecks.ts";
import { curveAt, markFlag, type Curve, type Play, type PlayOf, type Scene, type Trigger } from "../../../world/sceneSchema.ts";
import { checkCalm } from "./checkCalm.ts";
import { checkEnds, checkLength, effectLists, type Add } from "./checkTimes.ts";
import { flowsOf, type Flow } from "./flow.ts";

type Rooms = ReadonlyMap<string, ComposedRoom>;
export type SceneCheckOptions = { blocks?: BlockSpecs; /** Asset oder Figur → Clips aus dem Bericht */ clips?: AssetNodes; /** Asset → Knoten, nur gebaute */ nodes?: AssetNodes };
type Ctx = SceneCheckOptions & { room: ComposedRoom["room"]; content: ContentIndex; add: Add; open: Add; /** Figuren, die hier vorkommen dürfen */ people: readonly string[] };

const known = (content: ContentIndex, id: string) => content.cutscenes.has(id) || content.dialogs.has(id);

function checkTrigger(when: Trigger, path: string, flows: readonly Flow[], ctx: Ctx) {
  const { content, add, people } = ctx;
  if ("runs" in when) {
    if (!known(content, when.runs)) add("scene.unknown", `${path}.runs`, `Sequenz oder Gespräch „${when.runs}“ gibt es nicht. ${suggest(when.runs, [...content.cutscenes.keys(), ...content.dialogs.keys()])}`);
    return;
  }
  if (!("says" in when)) return;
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
    if (p.do === "own") for (const [name, c] of Object.entries(p.curves)) curve(`plays[${i}].curves.${name}`, c);
  });
  return out;
}

function inRoom(who: string, path: string, { people, add }: Ctx) {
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
/** Was der Inhalt direkt nach dieser Szene tut: Raumwechsel, die nächste Szene oder nichts davon */
function followers(id: string, lists: readonly Effect[][], scenes: ReadonlySet<string>): Set<"room" | "scene" | "free"> {
  return new Set(lists.flatMap((list) => list.flatMap((e, i) => {
    if (started(e) !== id) return [];
    const next = list.slice(i + 1).find((n) => !INSTANT.includes(n.type));
    return [next?.type === "changeRoom" ? "room" as const : scenes.has(started(next) ?? "") ? "scene" as const : "free" as const];
  })));
}

/** Verweise einer Szene. false: Es fehlt eine Marke oder Ansicht, dann rechnete alles Weitere mit Lücken. */
function checkNames(scene: Scene, flows: readonly Flow[], ctx: Ctx): boolean {
  const { room, add } = ctx, { marks = {}, shots, plays = [] } = scene, names = Object.keys(marks);
  for (const [name, m] of Object.entries(marks)) if (typeof m === "object" && "when" in m) checkTrigger(m.when, `marks.${name}.when`, flows, ctx);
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

function checkScene(id: string, scene: Scene, ctx: Ctx, scenes: ReadonlySet<string>, lists: readonly Effect[][]) {
  const { content, room, add } = ctx, sequence = scene.on === "cutscene";
  if (!(sequence ? content.cutscenes : content.dialogs).has(id)) return unknownScene(id, scene, ctx);
  const flows = flowsOf(content, scene.on, id), next = followers(id, lists, scenes);
  const nested = sequence ? flows.flatMap((f) => f.events).filter((e) => e.kind === "run" && scenes.has(e.name)).map((e) => e.name) : [];
  for (const name of new Set(nested)) add("scene.nested", "", `die Sequenz startet „${name}“, und das hat eine eigene Szene. Es läuft immer nur eine: nacheinander starten oder eine der beiden weglassen`);
  if (!checkNames(scene, flows, ctx)) return;
  checkLength(scene, flows, add);
  checkEnds(scene, id, room.id, content, flows, next.has("room"), add);
  checkCalm(scene, room, flows, next.size === 0 || next.has("free"), add);
}

function checkGives(ctx: Ctx) {
  const { room, nodes, add, open } = ctx;
  for (const [name, { asset, from, to }] of Object.entries(room.gives)) {
    for (const [field, who] of Object.entries({ from, to })) inRoom(who, `gives.${name}.${field}`, ctx);
    if (room.assets.some((a) => a.id === asset)) add("scene.give-twice", `gives.${name}.asset`, `„${asset}“ steht auch unter „assets“ in base.json. Dort streichen, sonst gibt es den Gegenstand zweimal und er zählt zum gebackenen Licht`);
    else if (nodes && !nodes.has(asset)) open("scene.target-missing", `gives.${name}.asset`, `„${asset}“ ist noch nicht gebaut, bis dahin steht dort ein Graukasten`);
  }
}

/** Alle Flags `szene.<id>.<marke>`, die ein Raum liest, mit Fundstelle */
function markFlags(value: unknown, path = ""): { flag: string; path: string }[] {
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => (k === "flag" && typeof v === "string" && /^szene\.[^.]+\./.test(v) ? [{ flag: v, path }] : markFlags(v, Array.isArray(value) ? `${path}[${k}]` : `${path}${path && "."}${k}`)));
}

export function checkScenes(rooms: Rooms, content: ContentIndex, options: SceneCheckOptions = {}): Issue[] {
  const issues: Issue[] = [], all = [...rooms.values()].flatMap(({ room }) => Object.entries(room.scenes)), scenes = new Set(all.map(([id]) => id));
  const flags = all.flatMap(([id, s]) => Object.keys(s.marks ?? {}).map((m) => markFlag(id, m))), lists = effectLists([...[...content.rooms.values()].map((r) => r.def), ...content.dialogs.values(), ...content.cutscenes.values(), ...[...content.items.values()].map((i) => i.def)]);
  for (const [id, { room, origins }] of rooms) {
    const def = content.rooms.get(id)?.def, file = `world3d/${id}/szenen.json`;
    if (!def) continue; // meldet room3d.room-unknown
    const to = (level: Issue["level"], prefix = ""): Add => (code, path, message) => void issues.push({ level, code, file, path: [prefix, path].filter(Boolean).join("."), message });
    const ctx: Ctx = { ...options, room, content, add: to("error"), open: to("open"), people: ["player", ...(def.characters ?? []).map((c) => c.character)] };
    for (const [name, scene] of Object.entries(room.scenes)) checkScene(name, scene, { ...ctx, add: to("error", `scenes.${name}`) }, scenes, lists);
    checkGives(ctx);
    for (const { flag, path } of markFlags(room)) if (!flags.includes(flag)) issues.push({ level: "error", code: "scene.mark-missing", file: origins.get(path.split(/[.[]/, 2).join(".")) ?? file, path, message: `die Marke zum Flag „${flag}“ gibt es in keiner Szene. ${suggest(flag, flags)}` });
  }
  return issues;
}
