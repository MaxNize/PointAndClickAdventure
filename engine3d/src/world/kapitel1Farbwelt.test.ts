// Die Farbwelt springt (docs/vertrag/farbwelten.md, „Wechsel“). Ein Zeitsprung darf sie nur wechseln, solange das Bild schwarz ist.
import assert from "node:assert/strict";
import test from "node:test";
import type { Effect } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { valueAt } from "../features/director/scenes/curve.ts";
import { content, worlds } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, paletteNow } from "./palettes.ts";
import { curveAt } from "./sceneSchema.ts";
import { timeWalk, type TimeContent } from "./timeWalk.ts";

const { rules } = composePalettes(loadGame(GAMES.kapitel1).world.files), named = new Set(JSON.stringify(rules).match(/zeit\.[\w-]+/g)), BLACK = 0.01;
const now = (flags: Iterable<string>) => paletteNow(rules, { flags: new Set(["kapitel1.begonnen", ...flags]), inventory: new Map() });
/** `since`: So lange (s) gilt beim Sprung schon jedes Flag, das dieselbe Sequenz vorher gesetzt hat */
type Jump = { id: string; at: number; since: ReadonlyMap<string, number>; from: string | undefined; to: string | undefined };

const isRule = (s: Effect, type: "setFlag" | "clearFlag") => s.type === type && named.has(s.flag);
const flagsOf = (steps: readonly Effect[], type: "setFlag" | "clearFlag") => steps.flatMap((s) => (isRule(s, type) ? [(s as { flag: string }).flag] : []));

/** Zeitsprung einer Zwischensequenz: von der Farbwelt der gelöschten Zeit in die der gesetzten, und wann (s, Sätze zählen nicht mit) */
function jumpsOf(id: string, steps: readonly Effect[]): Jump[] {
  const set = steps.findLastIndex((s) => isRule(s, "setFlag"));
  if (set < 0) return [];
  const timeOf = (n: number) => steps.slice(0, n).reduce((sum, s) => sum + (s.type === "wait" ? s.ms / 1000 : 0), 0), at = timeOf(set);
  const since = new Map(steps.slice(0, set).flatMap((s, n) => (s.type === "setFlag" ? [[s.flag, at - timeOf(n)] as const] : [])));
  return [{ id, at, since, from: now(flagsOf(steps, "clearFlag")), to: now(flagsOf(steps, "setFlag")) }];
}
const jumpsIn = (game: Pick<TimeContent, "cutscenes">) => [...game.cutscenes].flatMap(([id, { steps }]) => jumpsOf(id, steps as readonly Effect[]));
const jumps = jumpsIn(content);
const sceneRoom = (id: string) => [...worlds.keys()].find((r) => worlds.get(r)!.scenes[id]);

type Scene = NonNullable<ReturnType<typeof worlds.get>>["scenes"][string];
/** Das Flag, an dem eine Marke hängt */
function flagOf(scene: Scene, mark: string): string {
  const from = scene.marks?.[mark];
  return typeof from === "object" && "when" in from && "flag" in from.when ? from.when.flag : "";
}
/** Wie hell das Bild beim Sprung in diesem Raum ist. Ohne eigene 3D-Szene dort bleibt es hell. */
function exposureIn({ id, at, since }: Jump, room = ""): number {
  const scene = worlds.get(room)?.scenes[id], curve = scene?.look?.exposure;
  if (!curve) return 1;
  const { mark, keys } = curveAt(curve);
  // Hängt die Marke an einem Flag, das die Sequenz vorher setzt, läuft die Kurve seitdem. Sonst beginnt sie frühestens mit dem Sprung selbst.
  return valueAt(keys, mark === undefined ? at : (since.get(flagOf(scene, mark)) ?? 0));
}

const hasPalette = (room: string) => worlds.get(room)?.look?.palette !== undefined;
/** Sprünge, die man in einem Raum mit Farbwelt bei hellem Bild sähe. Beginnt jemand die Sequenz und der Raum bleibt unbekannt, zählt sie auch. */
function seenJumps(game: TimeContent, painted = hasPalette): string[] {
  const { starts } = timeWalk(game, named), text = JSON.stringify([game.rooms, game.dialogs, game.cutscenes, game.items].map((m) => [...m]));
  return jumpsIn(game).filter((j) => j.from !== j.to).flatMap((j) => {
    const rooms = starts.get(j.id);
    if (!rooms) return text.includes(`"cutscene":"${j.id}"`) ? [`${j.id}: Raum unbekannt`] : [];
    return [...rooms].filter((r) => painted(r) && exposureIn(j, r) > BLACK).map((r) => `${j.id} in ${r}`);
  });
}

/** Dieselbe Sequenz, nur springt die Zeit ohne Pause nach dem Beginn der Blende */
const hasty = (id: string): TimeContent => {
  const { steps, ...rest } = content.cutscenes.get(id)!, clear = steps.findIndex((s) => isRule(s as Effect, "clearFlag"));
  assert.equal(steps[clear - 1]!.type, "wait");
  return { ...content, cutscenes: new Map([...content.cutscenes, [id, { ...rest, steps: steps.toSpliced(clear - 1, 1) }]]) };
};

/** Der Inhalt mit einem Schritt mehr am Ende von `onEnter` eines Raums */
const entering = (room: string, ...steps: Effect[]): TimeContent => {
  const entry = content.rooms.get(room)!;
  return { ...content, rooms: new Map([...content.rooms, [room, { ...entry, def: { ...entry.def, onEnter: [...(entry.def.onEnter ?? []), ...steps] } }]]) };
};

test("FA-E-55: Wechselt ein Zeitsprung die Farbwelt, ist das Bild schwarz, oder er spielt in einem Raum ohne Farbwelt", () => {
  if (process.env.TABELLE) console.table(jumps.map((j) => ({ ...j, exposure: exposureIn(j, sceneRoom(j.id)) })));
  assert.ok(jumps.some((j) => j.id === "zeit-s1w19" && j.from === "albedo" && j.to === "albedo-winter"));
  const bright = jumps.filter((j) => j.from !== j.to && exposureIn(j, sceneRoom(j.id)) > BLACK);
  // zeit-s2w1 startet noch niemand. Bekommt sein Raum eine Farbwelt, muss die Blende davor.
  assert.deepEqual(bright.map((j) => j.id).sort(), ["zeit-s2w1"]);
  assert.deepEqual(seenJumps(content), []);
});

test("FA-E-55: Rot wird es, sobald jemand einen hellen Zeitsprung in einem Raum mit Farbwelt startet, auch über einen Dialog oder in einem unbekannten Raum", () => {
  const start = { type: "startCutscene", cutscene: "zeit-s2w1" } as const, everywhere = () => true, dialog = [...content.dialogs.keys()][0]!, node = { lines: [{ speaker: "vita", text: "Weiter." }], effects: [start] };
  assert.deepEqual(seenJumps(content, everywhere), [], "Abgedeckte Sprünge und zeit-s2w1 ohne Start zählen nicht");
  assert.deepEqual(seenJumps(hasty("semester1-ende")), ["semester1-ende in tore"], "Ohne Pause ist das Bild beim Sprung noch hell");
  assert.deepEqual(seenJumps(entering("zimmer", start), (r) => r === "zimmer"), ["zeit-s2w1 in zimmer"]);
  assert.deepEqual(seenJumps(entering("zimmer", start), (r) => r === "tore"), []);
  assert.deepEqual(seenJumps(entering("bibliothek", { type: "startCutscene", cutscene: "zeit-s1w19" }), everywhere).filter((s) => s.startsWith("zeit-s1w19")), ["zeit-s1w19 in bibliothek"], "Die Blende gibt es nur im Festsaal");
  const talk = new Map([...content.dialogs, [dialog, { ...content.dialogs.get(dialog)!, start: "neu", nodes: { neu: node } }]]) as unknown as TimeContent["dialogs"];
  assert.deepEqual(seenJumps({ ...entering("zimmer", { type: "startDialog", dialog }), dialogs: talk }, (r) => r === "zimmer"), ["zeit-s2w1 in zimmer"]);
  const lost = new Map([...content.dialogs, ["niemand", { ...content.dialogs.get(dialog)!, id: "niemand", start: "neu", nodes: { neu: node } }]]) as unknown as TimeContent["dialogs"];
  assert.deepEqual(seenJumps({ ...content, dialogs: lost }), ["zeit-s2w1: Raum unbekannt"]);
});

test("FA-E-55: Auch Aktionen in Räumen und Dialogen lassen zwischen alter und neuer Zeit kein Bild vergehen, über Raumwechsel hinweg", () => {
  assert.deepEqual(timeWalk(content, named).torn, []);
  const out = { type: "clearFlag", flag: "zeit.s1w20" } as const, into = { type: "setFlag", flag: "zeit.s2w1" } as const, wait = { type: "wait", ms: 100 } as const, go = { type: "changeRoom", room: "tore", spawn: "von-zimmer" } as const;
  const torn = (...steps: Effect[]) => timeWalk(entering("zimmer", ...steps), named).torn.filter((w) => w.startsWith("rooms/zimmer onEnter"));
  assert.deepEqual([torn(out, into), torn(into, out, wait), torn(out, go)], [[], [], []], "Direkt hintereinander, erst neu und dann alt, oder der nächste Raum setzt sie sofort");
  assert.deepEqual(torn(out, wait, into), ["rooms/zimmer onEnter: wait"]);
  assert.deepEqual(torn(out), ["rooms/zimmer onEnter: Ende der Aktion"]);
  const late = entering("tore"), tore = late.rooms.get("tore")!;
  const rooms = new Map([...late.rooms, ["tore", { ...tore, def: { ...tore.def, onEnter: [wait, ...tore.def.onEnter!] } }]]);
  assert.deepEqual(timeWalk({ ...late, rooms }, named).torn, ["rooms/tore onEnter: wait"], "Tore wartet, bevor es den Morgen setzt");
});

test("FA-E-55: In einer Zwischensequenz: Zwischen dem Ende der alten Zeit und dem Beginn der neuen vergeht kein Bild", () => {
  const torn = [...content.cutscenes].flatMap(([id, { steps }]) => {
    const all = steps as readonly Effect[], at = (type: string) => all.flatMap((s, i) => (s.type === type && "flag" in s && named.has(s.flag) ? [i] : [])), [out] = at("clearFlag"), into = at("setFlag").at(-1);
    return out !== undefined && into !== undefined && all.slice(out, into).some((s) => s.type !== "clearFlag" && s.type !== "setFlag") ? [id] : [];
  });
  assert.deepEqual(torn, []);
});
