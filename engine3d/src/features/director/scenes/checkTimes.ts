// Zeiten einer Szene gegen den Ablauf im Kern (FA-E-41): Endet sie, bevor alles gezeigt ist? Und steht jede Figur am Ende dort, wo der Kern sie hat?
import type { Condition, Effect } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { curveAt, type Curve, type Play, type PlayOf, type Scene } from "../../../world/sceneSchema.ts";
import { markTime, shotStarts, type Flow, type FlowContent } from "./flow.ts";
import { lengthOf } from "./track.ts";

type Item = { path: string; mark: string | undefined; sec: number };
export type Add = (code: string, path: string, message: string) => void;
const METER = 0.005, SLACK = 0.05, OFF = 0.1;

const curve = (path: string, c: Curve, mark?: string): Item => { const { mark: own, keys } = curveAt(c, mark); return { path, mark: own, sec: keys.at(-1)![0] }; };
/** Wann jeder Teil eines Bausteins fertig ist. Bei `go` zählt der Beginn: Wer aus dem Bild geht, darf noch unterwegs sein. */
function itemsOf(play: Play, path: string): Item[] {
  const at = (part: string, sec: number): Item => ({ path: `${path}.${part}`, mark: play.mark, sec });
  if (play.do === "text") return [at("at", Math.max(...play.at)), ...(play.until === undefined ? [] : [at("until", play.until)])];
  if (play.do === "door") return [curve(`${path}.open`, play.open, play.mark)];
  if (play.do === "own") return Object.entries(play.curves).map(([name, c]) => curve(`${path}.curves.${name}`, c, play.mark));
  return [...(play.go ?? []).map(([from], i) => at(`go[${i}]`, from)), ...(play.clips ?? []).map(([, , to], i) => at(`clips[${i}]`, to))];
}

type End = { path: string; from: number | undefined; sec: number };
/** Beginn und Dauer von allem, was die Szene in diesem Ablauf zeigt */
function endsIn(scene: Scene, flow: Flow): End[] {
  const looks = Object.entries(scene.look ?? {}).flatMap(([name, c]) => (c ? [curve(`look.${name}`, c)] : [])), items = [...looks, ...(scene.plays ?? []).flatMap((p, i) => itemsOf(p, `plays[${i}]`))];
  const starts = shotStarts(scene, (m) => markTime(scene, m, flow));
  return [...items.map(({ path, mark, sec }) => ({ path, from: markTime(scene, mark, flow), sec })), ...scene.shots.map((shot, i) => ({ path: `shots[${i}]`, from: starts[i], sec: shot.sec ?? lengthOf(shot) }))];
}

/** `scene.too-long`, für Sequenzen und für `stay`, wenn der Ablauf feststeht. Je Stelle zählt der kürzeste Ablauf. */
export function checkLength(scene: Scene, flows: readonly Flow[], add: Add): void {
  if (scene.on === "dialog" && scene.back !== "stay") return;
  const most = new Map<string, { over: number; end: number; least: number }>(), hint = scene.on === "dialog" ? "Sätze lassen sich wegklicken und zählen nicht. " : "";
  // Ohne Beginn kommt die Marke in diesem Zweig nicht vor.
  const late = flows.filter((f) => !f.open).flatMap((flow) => endsIn(scene, flow).map(({ path, from = -Infinity, sec }) => ({ path, end: from + sec, over: from + sec - flow.t, least: flow.t }))).filter(({ over }) => over > SLACK);
  for (const { path, ...one } of late) if (one.over > (most.get(path)?.over ?? 0)) most.set(path, one);
  for (const [path, { over, end, least }] of most) add("scene.too-long", path, `endet bei ${end.toFixed(1)} s, die Szene dauert mindestens ${least.toFixed(1)} s. ${hint}Im Ablauf ${over.toFixed(1)} s länger warten („wait“) oder hier kürzen`);
}

type Point = PlayOf<"figure">["points"][number];
const place = ([x, z, y = 0]: Point, [x2, z2, y2 = 0]: Point, k: number) => [x + (x2 - x) * k, z + (z2 - z) * k, y + (y2 - y) * k] as const;
/** Ort `[x, z, Höhe des Bodens]` eines Körpers `t` Sekunden nach dem Anker seines Bausteins, Meter des Raums. Das Tempo gilt in der Ebene. */
export function placeAt({ points, speed = 0, go = [] }: Pick<PlayOf<"figure">, "points" | "speed" | "go">, t: number): readonly [x: number, z: number, ground: number] {
  let left = speed * go.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(t, to) - from), 0);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left < long) return place(a, b, left / long);
    left -= long;
  }
  return place(points.at(-1)!, points.at(-1)!, 0);
}

const flagsOf = (c: Condition): string[] => ("flag" in c ? [c.flag] : "hasItem" in c ? [] : "not" in c ? flagsOf(c.not) : ("all" in c ? c.all : c.any).flatMap(flagsOf));
/** Kann die Figur am Ende dieses Ablaufs noch zu sehen sein? Was er nicht setzt, ist offen. */
function maySee(when: Condition | undefined, { events }: Flow): boolean {
  if (when === undefined) return true;
  const known = new Map(events.filter(({ kind }) => kind === "set" || kind === "clear").map((e) => [e.name, e.kind === "set"])), free = [...new Set(flagsOf(when))].filter((f) => !known.has(f)).slice(0, 10);
  const inventory = new Map<string, number>(), set = [...known].filter(([, on]) => on).map(([f]) => f);
  return Array.from({ length: 2 ** free.length }, (_, bits) => new Set([...set, ...free.filter((_f, i) => bits & (1 << i))])).some((flags) => evalCondition(when, { flags, inventory }));
}

type Spot = readonly [number, number];
/** Jede Effektliste, auch verschachtelt */
export function effectLists(value: unknown): Effect[][] {
  if (value === null || typeof value !== "object") return [];
  const inner = Object.values(value).flatMap(effectLists);
  return Array.isArray(value) && value.length > 0 && value.every((e) => typeof (e as { type?: unknown } | null)?.type === "string") ? [value as Effect[], ...inner] : inner;
}
const spot = ({ x, y }: { x: number; y: number }): Spot => [x * METER, y * METER];

/** Plätze, an denen der Kern eine Figur nach der Szene haben kann: das letzte Ziel in der Szene selbst, sonst jeder Platz, den der Inhalt kennt */
function spots(content: FlowContent, room: string, who: string, scene: { on: Scene["on"]; id: string }): Spot[] {
  const def = content.rooms.get(room)!.def, hero = who === "player", self = content.game?.player;
  const walks = (value: unknown) => effectLists(value).flat().flatMap((e) => (e.type === "walkTo" && (e.character === undefined || e.character === self ? hero : e.character === who) ? [e] : []));
  const target = (e: ReturnType<typeof walks>[number]): Spot[] => (e.x !== undefined && e.y !== undefined ? [spot({ x: e.x, y: e.y })] : hotspots(e.hotspot));
  const hotspots = (name?: string): Spot[] => Object.entries(def.hotspots ?? {}).flatMap(([h, { walkTo }]) => (walkTo && (name === undefined || h === name) ? [spot(walkTo)] : []));
  const own = walks(scene.on === "cutscene" ? content.cutscenes.get(scene.id) : content.dialogs.get(scene.id)).at(-1);
  if (own) return target(own);
  const all = [def, ...content.dialogs.values(), ...content.cutscenes.values()].flatMap(walks).flatMap(target);
  if (!hero) return [...(def.characters ?? []).filter((c) => c.character === who).map(spot), ...all];
  return [...Object.values(def.spawns).map(spot), ...hotspots(), ...(def.characters ?? []).flatMap((c) => (c.walkTo ? [spot(c.walkTo)] : [])), ...all];
}

/** Wo die Figur am Ende dieses Ablaufs steht, und in welchem Baustein. Steht die Dauer nicht fest, zählt das Ende des Weges. */
function endOf(scene: Scene, figures: readonly { play: PlayOf<"figure">; i: number }[], flow: Flow): { i: number; at: Spot } {
  const end = scene.on === "cutscene" && !flow.open ? flow.t : Infinity, timed = figures.map((f) => ({ ...f, from: markTime(scene, f.play.mark, flow) }));
  const last = timed.findLast(({ play, from }) => from !== undefined && from + (play.go?.[0]?.[0] ?? 0) <= end) ?? timed[0]!;
  const [x, z] = placeAt(last.play, end - (last.from ?? 0));
  return { i: last.i, at: [x, z] };
}

/** `scene.end-jump`. `leaves`: Nach der Szene wechselt der Raum. */
export function checkEnds(scene: Scene, id: string, room: string, content: FlowContent, flows: readonly Flow[], leaves: boolean, add: Add): void {
  if (leaves || flows.some((f) => f.events.some((e) => e.kind === "room") || f.over)) return;
  const figures = Map.groupBy((scene.plays ?? []).flatMap((play, i) => (play.do === "figure" ? [{ play, i }] : [])), ({ play }) => play.who);
  for (const [who, mine] of figures) {
    const seen = content.rooms.get(room)!.def.characters?.find((c) => c.character === who)?.visibleIf, places = spots(content, room, who, { on: scene.on, id });
    // Wer nicht im Raum steht, hat keinen Platz. Das meldet schon scene.figure-missing.
    const jump = places.length === 0 ? undefined : flows.filter((f) => maySee(seen, f)).map((f) => endOf(scene, mine, f)).map((e) => ({ ...e, off: Math.min(...places.map(([x, z]) => Math.hypot(x - e.at[0], z - e.at[1]))) })).find(({ off }) => off > OFF);
    if (jump) add("scene.end-jump", `plays[${jump.i}].points`, `„${who}“ steht am Ende bei [${jump.at.map((v) => v.toFixed(2)).join(", ")}], das sind ${jump.off.toFixed(2)} m neben dem Platz im Spielkern. Erlaubt sind ${OFF} m, sonst springt die Figur`);
  }
}
