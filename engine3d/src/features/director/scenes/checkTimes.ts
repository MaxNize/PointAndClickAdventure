// Zeiten einer Szene gegen den Ablauf im Kern (FA-E-41): Endet sie, bevor alles gezeigt ist? Und steht jede Figur am Ende dort, wo der Kern sie hat?
import type { ContentIndex } from "@engine/core/content/load.ts";
import { laterLists, type LaterContent } from "@engine/core/content/laterLists.ts";
import { isScaleEffect } from "@engine/core/content/scaleFacts.ts";
import type { CharacterPlacement, Effect } from "@engine/core/schema/index.ts";
import type { Room3D } from "../../../world/schema.ts";
import { curveAt, type Curve, type Play, type PlayOf, type Scene } from "../../../world/sceneSchema.ts";
import { liveShots, rideOf } from "./checkCalm.ts";
import { mayHold } from "./facts.ts";
import { markTime, shotStarts, speaker, type Flow, type FlowContent, type FlowEvent, type WalkTo } from "./flow.ts";
import { activeOf, placeAt } from "./plays/walk.ts";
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
  return [...(play.go ?? []).map(([from], i) => at(`go[${i}]`, from)), ...(play.clips ?? []).map(([, , to], i) => at(`clips[${i}]`, to)), ...(play.turn ? [curve(`${path}.turn`, play.turn, play.mark)] : [])];
}

type End = { path: string; from: number | undefined; sec: number };
/** Beginn und Dauer von allem, was die Szene in diesem Ablauf zeigt */
function endsIn(scene: Scene, world: Room3D, flow: Flow): End[] {
  const looks = Object.entries(scene.look ?? {}).flatMap(([name, c]) => (c ? [curve(`look.${name}`, c)] : [])), items = [...looks, ...(scene.plays ?? []).flatMap((p, i) => itemsOf(p, `plays[${i}]`))];
  const starts = shotStarts(scene, (m) => markTime(scene, m, flow)), live = liveShots(starts), { done } = rideOf(scene, world, live), last = live.at(-1);
  // Bei der letzten Einstellung zählt, wann die Kamera wirklich steht. Über jede andere wächst vorher die nächste.
  const shots = scene.shots.map((shot, i): End => ({ path: `shots[${i}]`, ...(i === last?.i ? { from: 0, sec: done } : { from: starts[i], sec: Math.max(shot.sec ?? 0, lengthOf(shot)) }) }));
  return [...items.map(({ path, mark, sec }) => ({ path, from: markTime(scene, mark, flow), sec })), ...shots];
}

/** `scene.too-long`, für Sequenzen und für `stay`, wenn der Ablauf feststeht. Je Stelle zählt der kürzeste Ablauf. In jedem anderen Gespräch zählen nur die Türen: Sie fielen beim Wegklicken sonst mitten in der Bewegung zu. */
export function checkLength(scene: Scene, world: Room3D, flows: readonly Flow[], add: Add): void {
  const all = scene.on === "cutscene" || scene.back === "stay", counts = (path: string) => all || path.endsWith(".open");
  const most = new Map<string, { over: number; end: number; least: number }>(), hint = scene.on === "dialog" ? "Sätze lassen sich wegklicken und zählen nicht. " : "";
  // Ohne Beginn kommt die Marke in diesem Zweig nicht vor.
  const late = flows.filter((f) => !f.open).flatMap((flow) => endsIn(scene, world, flow).filter(({ path }) => counts(path)).map(({ path, from = -Infinity, sec }) => ({ path, end: from + sec, over: from + sec - flow.t, least: flow.t }))).filter(({ over }) => over > SLACK);
  for (const { path, ...one } of late) if (one.over > (most.get(path)?.over ?? 0)) most.set(path, one);
  for (const [path, { over, end, least }] of most) add("scene.too-long", path, `endet bei ${end.toFixed(1)} s, die Szene dauert mindestens ${least.toFixed(1)} s. ${hint}Im Ablauf ${over.toFixed(1)} s länger warten („wait“) oder hier kürzen`);
}

export type Spot = readonly [number, number];
/** Jede Effektliste, auch verschachtelt */
export function effectLists(value: unknown): Effect[][] {
  if (value === null || typeof value !== "object") return [];
  const inner = Object.values(value).flatMap(effectLists);
  return Array.isArray(value) && value.length > 0 && value.every((e) => typeof (e as { type?: unknown } | null)?.type === "string") ? [value as Effect[], ...inner] : inner;
}
/** Alles, was Effektlisten enthält oder selbst eine ist: Räume, Gespräche, Sequenzen, Gegenstände, Handlungszähler, Waagen, Sanduhren, Bretter, Schrittrunden, Zeitspiele und Epiloge */
export const effectSources = ({ rooms, dialogs, cutscenes, items, counters, scales, clocks, boards, rounds, timings, epilogs }: Pick<ContentIndex, "rooms" | "dialogs" | "cutscenes" | "items"> & LaterContent): unknown[] =>
  [...dialogs.values(), ...cutscenes.values(), ...[rooms, items, counters, scales, clocks, boards, rounds, timings, epilogs].flatMap((files) => [...files.values()].map(({ def }) => def))];

/** Sanduhren, die ein Gespräch oder eine Sequenz startet, auch in Gesprächen und Sequenzen darin und nach einem Epilog */
const clocksIn = (value: unknown, content: Pick<ContentIndex, "dialogs" | "cutscenes" | "epilogs">, seen = new Set<unknown>()): Effect[] =>
  effectLists(value).flat().flatMap((e) => {
    if (e.type === "startClock") return [e];
    const inner = e.type === "startDialog" ? content.dialogs.get(e.dialog) : e.type === "startCutscene" ? content.cutscenes.get(e.cutscene) : e.type === "startEpilog" ? content.epilogs.get(e.epilog)?.def.after : undefined;
    return !inner || seen.has(inner) ? [] : clocksIn(inner, content, seen.add(inner));
  });
/**
 * Was ein Effekt über Handlungszähler, Waage oder Sanduhr auslösen kann, je Liste mit Namen. Aus einem Gespräch oder einer Sequenz zählt,
 * was erst danach kommt: der Gleichstand einer Waage und der Ablauf einer Sanduhr.
 */
function triggered(e: Effect, content: Pick<ContentIndex, "dialogs" | "cutscenes"> & LaterContent): (readonly [name: string, list: readonly Effect[]])[] {
  if (e.type === "startDialog") return [[`dialog ${e.dialog}`, [...effectLists(content.dialogs.get(e.dialog)).flat().filter(isScaleEffect), ...clocksIn(content.dialogs.get(e.dialog), content)]]];
  if (e.type === "startCutscene") return [[`cutscene ${e.cutscene}`, clocksIn(content.cutscenes.get(e.cutscene), content)]];
  return laterLists(e, content).map(({ name, list }) => [name, list]);
}
/** Jeder Effekt darin, dazu was Handlungszähler, Waagen und Sanduhren davon auslösen, jede Liste einmal */
export function effectsIn(value: unknown, content: Parameters<typeof triggered>[1], seen = new Set<string>()): Effect[] {
  return effectLists(value).flat().flatMap((e) => [e, ...triggered(e, content).flatMap(([name, list]) => (seen.has(name) ? [] : effectsIn(list, content, seen.add(name))))]);
}
const spot = ({ x, y }: { x: number; y: number }): Spot => [x * METER, y * METER];

const entriesOf = (content: FlowContent, room: string, who: string) => content.rooms.get(room)!.def.characters?.filter((c) => c.character === who) ?? [];
/** Einträge einer Figur, die nach diesen Ereignissen gelten können (FA-E-49): Ihre Bedingung kann erfüllt sein, und keiner davor gilt sicher. */
const mayStand = (entries: readonly CharacterPlacement[], events: readonly FlowEvent[]) => {
  const may = ({ visibleIf: when }: CharacterPlacement, want: boolean) => (when === undefined ? want : mayHold(when, events, want)), sure = entries.findIndex((c) => !may(c, false));
  return entries.slice(0, sure < 0 ? undefined : sure + 1).filter((c) => may(c, true));
};

/**
 * Plätze, an denen der Kern eine Figur nach diesen Ereignissen haben kann. Läuft sie im Ablauf selbst, zählt das Ziel ihres letzten
 * Wegs. Sonst zählt jeder Platz, den der Inhalt kennt, ohne Wege aus Zweigen, die dieser Ablauf nicht nimmt (`flows`: alle Abläufe der
 * Szene). Bekommt eine Figur danach einen anderen Eintrag in room.json, verwirft der Kern das Ziel, und sie steht dort (FA-E-49).
 */
export function spots(content: FlowContent, room: string, who: string, flows: readonly Flow[]): (events: readonly FlowEvent[]) => Spot[] {
  const def = content.rooms.get(room)!.def, placed = entriesOf(content, room, who), own = new Set(flows.flatMap((f) => f.events.flatMap(({ to }) => to ?? [])));
  const hotspots = (name?: string): Spot[] => Object.entries(def.hotspots ?? {}).flatMap(([h, { walkTo }]) => (walkTo && (name === undefined || h === name) ? [spot(walkTo)] : []));
  const target = ({ x, y, hotspot }: WalkTo): Spot[] => (x !== undefined && y !== undefined ? [spot({ x, y })] : hotspots(hotspot));
  const earlier = [def, ...content.dialogs.values(), ...content.cutscenes.values(), ...[content.counters, content.scales, content.clocks, content.boards, content.rounds, content.epilogs, content.timings].flatMap((files) => [...files.values()].map((f) => f.def))].flatMap((v) => effectLists(v).flat()).flatMap((e) => (e.type === "walkTo" && speaker(e.character, content) === who && !own.has(e) ? target(e) : []));
  const anywhere = who === "player" ? [...Object.values(def.spawns).map(spot), ...hotspots(), ...(def.characters ?? []).flatMap((c) => (c.walkTo ? [spot(c.walkTo)] : [])), ...earlier] : [];
  return (events) => {
    const last = events.findLastIndex((e) => e.kind === "walk" && e.name === who), goal = last < 0 ? undefined : target(events[last]!.to!);
    if (who === "player") return goal ?? anywhere;
    const before = mayStand(placed, events.slice(0, Math.max(0, last))), now = mayStand(placed, events), stays = before.length > 0 && before.every((c) => now.includes(c));
    const entries = goal && stays && before.length === now.length ? [] : now.map(spot);
    return [...entries, ...(stays ? goal ?? earlier : [])];
  };
}

/** Wo die Figur am Ende dieses Ablaufs steht, und in welchem Baustein. Steht die Dauer nicht fest, zählt das Ende des Weges. */
function endOf(scene: Scene, figures: readonly { play: PlayOf<"figure">; i: number }[], flow: Flow): { i: number; at: Spot } {
  const end = scene.on === "cutscene" && !flow.open ? flow.t : Infinity, since = (mark?: string) => { const from = markTime(scene, mark, flow); return from === undefined || end < from ? undefined : end - from; };
  const play = activeOf(figures.map((f) => f.play), since), [x, z] = placeAt(play, since(play.mark) ?? -1);
  return { i: figures.find((f) => f.play === play)!.i, at: [x, z] };
}

/** `scene.end-jump`. `leaves`: Nach der Szene wechselt der Raum. */
export function checkEnds(scene: Scene, room: string, content: FlowContent, flows: readonly Flow[], leaves: boolean, add: Add): void {
  if (leaves || flows.some((f) => f.events.some((e) => e.kind === "room") || f.over)) return;
  const figures = Map.groupBy((scene.plays ?? []).flatMap((play, i) => (play.do === "figure" ? [{ play, i }] : [])), ({ play }) => play.who);
  for (const [who, mine] of figures) {
    const entries = entriesOf(content, room, who), placesIn = spots(content, room, who, flows);
    // Wer nicht im Raum steht, hat keinen Platz. Das meldet schon scene.figure-missing. Wer nach diesem Ablauf nirgends mehr zu sehen ist, springt nicht.
    const jump = flows.filter(({ events }) => entries.length === 0 || mayStand(entries, events).length > 0).map((f) => {
      const end = endOf(scene, mine, f), places = placesIn(f.events);
      return { ...end, off: places.length === 0 ? 0 : Math.min(...places.map(([x, z]) => Math.hypot(x - end.at[0], z - end.at[1]))) };
    }).find(({ off }) => off > OFF);
    if (jump) add("scene.end-jump", `plays[${jump.i}].points`, `„${who}“ steht am Ende bei [${jump.at.map((v) => v.toFixed(2)).join(", ")}], das sind ${jump.off.toFixed(2)} m neben dem Platz im Spielkern. Erlaubt sind ${OFF} m, sonst springt die Figur`);
  }
}
