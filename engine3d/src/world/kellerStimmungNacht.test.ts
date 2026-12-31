// Stimmung im Kellerflügel in der letzten Nacht (Kapitel 3): Sie läuft einmal vor der Begegnung, ändert nichts am Rätsel und lässt nichts zurück. Gespielt im Kern, ohne Grafik.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { SECOND_STROKE } from "../features/sound/blocks/keller.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { CALM_MS } from "./moodRamp.ts";

const game = loadGame(GAMES.kapitel3), ROOM = "kellerfluegel", world = game.worlds.get(ROOM)!, { def } = game.content.rooms.get(ROOM)!;
const STRIKE = "k3-stimmung-c", LEATHER = "k3-stimmung-c-2";
const SCENE = "k3-keller-stimmung-c", MEETING = "k3-r03-e2", ONCE = "k3.keller.stimmung-c", GUARD = "zweite-wache-am-incendium";
const NIGHT = ["k2.r07.geloest", ...[1, 2, 3].map((n) => `kapitel${n}.begonnen`), "zeit.s6w4", "tag.abend", "k3.w4.nacht", "k3.r03.begonnen", "k3.r03.s2.frei"];
type Cond = Parameters<typeof evalCondition>[0];
type Step = { type: string; flag?: string; ms?: number; cond?: Cond; then?: Step[]; else?: Step[]; cutscene?: string };
const shows = (cond: Cond | undefined, flags: Iterable<string>) => !cond || evalCondition(cond, { ...initialState(), flags: new Set(flags) });
const drivesAt = (flags: Iterable<string>) => { const drives = createRoomDrives(world, def); drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return drives; };
const dark = (flags: Iterable<string>) => drivesAt(flags).moods.get("vorspann-schwarz")! > 0, own = (flags: readonly string[]) => flags.filter((f) => f.startsWith("k3.keller."));

/** Was in einer Sequenz samt der Stimmung darin nacheinander gilt, mit der Zeit in ms. Wege und Sätze zählen nicht als Zeit. */
function timeline(id: string, start: string[]) {
  const flags = new Set(start), out: { at: number; flag: string; flags: Set<string> }[] = [];
  let at = 0;
  const run = (steps: Step[]) => { for (const s of steps) {
    if (s.type === "wait") at += s.ms!;
    if (s.type === "if") run((shows(s.cond, flags) ? s.then : s.else) ?? []);
    if (s.type === "startCutscene" && s.cutscene === SCENE) run(game.content.cutscenes.get(SCENE)!.steps as Step[]);
    if (s.type === "setFlag") flags.add(s.flag!); else if (s.type === "clearFlag") flags.delete(s.flag!); else continue;
    out.push({ at, flag: s.flag!, flags: new Set(flags) });
  } };
  run(game.content.cutscenes.get(id)!.steps as Step[]);
  return out;
}
/** Geht in einen der Gänge und beantwortet die Begegnung. `skip` überspringt die Sequenz, bis das Gespräch fragt. */
function meet(more: string[], skip: boolean, answers = ["seite"]) {
  const states: { flags: string[]; room: string }[] = [], choose = answers.map((option) => ({ do: "choose", option }));
  const way = { schemaVersion: 1, from: { room: ROOM, player: { x: 420, y: 1250, facing: "back" }, flags: [...NIGHT, ...more], inventory: [] }, steps: [{ do: "exit", target: "hotspot-muendung-links" }, ...(skip ? [{ do: "skip" }] : []), ...choose], expect: { without: ["k3.r03.schwarz"] } };
  const { failure, errors } = playWay(game, way as never, (s: { flags: Iterable<string>; room: string }) => { states.push({ flags: [...s.flags].sort(), room: s.room }); });
  assert.deepEqual([failure, errors], [undefined, []]);
  return states;
}

test("FA-E-86: Die Stimmung läuft vor der Begegnung genau einmal", () => {
  const first = own(timeline(MEETING, NIGHT).map((s) => s.flag)), second = own(timeline(MEETING, [...NIGHT, ONCE]).map((s) => s.flag));
  assert.deepEqual([first.at(-1), first.filter((f) => f === ONCE).length, second], [ONCE, 1, []]);
});

test("FA-E-86: Angesehen, übersprungen und beim zweiten Mal gilt danach derselbe Stand, und kein Takt bleibt stehen", () => {
  for (const answers of [["seite"], ["nische", "seite"], ["nische", "nische", "nische"]]) {
    const [seen, skipped, again] = [meet([], false, answers), meet([], true, answers), meet([ONCE], false, answers)].map((s) => s.at(-1)!);
    assert.deepEqual(skipped, seen, answers.join());
    assert.deepEqual(again, seen, answers.join());
    assert.deepEqual(own(seen!.flags), [ONCE]);
  }
});

test("FA-E-86: Die Wache steht nie an zwei Plätzen, und im Dunkeln kommt sie dazu", () => {
  const places = def.characters!.filter((c) => c.character === GUARD), at = (flags: Set<string>) => places.filter((p) => shows(p.visibleIf, flags)).length;
  const steps = timeline(MEETING, NIGHT), counts = steps.map((s) => at(s.flags)), comes = counts.indexOf(1);
  assert.ok(Math.max(...counts) === 1 && dark(steps[comes]!.flags), counts.join());
});

test("FA-E-86: Es wird einmal dunkel und einmal hell, dazwischen liegen über 0,4 s", () => {
  const steps = timeline(SCENE, NIGHT), turns = steps.filter((s, i) => dark(s.flags) !== (i > 0 && dark(steps[i - 1]!.flags)));
  assert.deepEqual(turns.map((s) => dark(s.flags)), [true, false]);
  assert.ok(turns[1]!.at - turns[0]!.at >= 400);
});

test("FA-E-37: Die Ansicht schneidet erst, wenn es auch bei „Bewegung verringern“ ganz dunkel ist, und fährt danach ruhig zurück", () => {
  const { marks = {}, shots = [], back } = world.scenes[SCENE]!, steps = timeline(SCENE, NIGHT), start = steps.find((s) => dark(s.flags))!.at;
  const cuts = shots.slice(1).map((shot) => { const { flag } = (marks[shot.mark!] as { when: { flag: string } }).when; return { how: shot.how, step: steps.find((s) => s.flag === flag)! }; });
  assert.equal(cuts.length, 1);
  for (const { how, step } of cuts) assert.ok(how === "schnitt" && dark(step.flags) && step.at - start >= CALM_MS, `${step.at - start} ms dunkel`);
  assert.ok(typeof back === "number" && back >= 2, "ruhige Rückfahrt");
});

test("FA-E-73: Im Dunkeln klingt nur der Wind, bis Stahl auf Stein schlägt, und mit dem zweiten Schlag kommt das Licht", () => {
  const on = (flags: Set<string>) => { const drives = drivesAt(flags); return Object.keys(world.sounds).filter((k) => k !== "hall" && drives.isOn("sounds", k)); };
  const steps = timeline(SCENE, NIGHT).filter((s) => dark(s.flags));
  assert.ok(steps.length > 1);
  for (const { flags } of steps) assert.deepEqual(on(flags), flags.has("k3.keller.takt-c") ? ["k3-weg-4-links", STRIKE] : ["k3-weg-4-links"]);
  const all = timeline(SCENE, NIGHT), first = (key: string) => all.find((s) => on(s.flags).includes(key))!.at, light = all.find((s, i) => i > 0 && dark(all[i - 1]!.flags) && !dark(s.flags))!.at;
  assert.equal(light - first(STRIKE), SECOND_STROKE * 1000);
  assert.ok(first(LEATHER) - first(STRIKE) >= 1800, "Erst wenn die Flamme steht, knarzt das Leder");
});

test("FA-E-41: Zur Begegnung tritt die Wache aus dem dunklen Gang auf ihren Platz, die Ansicht bleibt dabei stehen", () => {
  const ENTRY = "k3-r03-wache", { shots, plays = [], back } = world.scenes[ENTRY]!, walk = plays.find((p) => p.do === "figure" && p.who === GUARD), home = def.characters!.find((c) => c.character === GUARD && shows(c.visibleIf, [...NIGHT, "k3.r03.e2.laeuft"]))!;
  assert.ok(walk?.do === "figure");
  const [start] = walk.points, end = walk.points.at(-1)!, long = walk.points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - walk.points[i]![0], p[1] - walk.points[i]![1]), 0);
  assert.ok(start![1] < -1.5, "Sie beginnt hinter der Mündung");
  assert.deepEqual([end[0] / 0.005, end[1] / 0.005], [home.x, home.y]);
  const { steps } = game.content.cutscenes.get(ENTRY)! as { steps: Step[] };
  assert.ok(steps.reduce((ms, s) => ms + (s.ms ?? 0), 0) >= (long / walk.speed!) * 1000, "Die Sequenz wartet, bis sie steht");
  assert.deepEqual([shots.map((s) => s.path), back], [["k3-e2"], 0]);
});
