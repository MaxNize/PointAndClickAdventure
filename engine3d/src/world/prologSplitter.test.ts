// Der Splitter-Moment (Sequenz `splitter`, FA-E-41): Ablauf im Kern und der Weg von Vitas Schatten über die Wände.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { valueAt, type Keys } from "../features/director/scenes/curve.ts";
import { flowsOf, markTime } from "../features/director/scenes/flow.ts";
import { loadGame } from "./loadGame.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), ROOM = "pruefungssaal", GUTTA = "cognitio-gutta-professor";
const world = worlds.get(ROOM)!, room = content.rooms.get(ROOM)!.def, scene = world.scenes.splitter!, STEP = 100;
const of = (id: string) => room.characters!.find((c) => c.character === id)!;
const FLAGS = ["pruefung.begonnen", "pruefung.bestanden"];

/** Führt Wirkungen aus und überspringt die Sequenz nach `skipAt` ms, `undefined` spielt sie ganz. */
function play(effects: readonly Effect[], skipAt?: number) {
  const runtime = createRuntime(content, { room: ROOM, spawn: Object.keys(room.spawns)[0]! }), said: [string, string][] = [];
  runtime.start();
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  runtime.runEffects(FLAGS.map((flag) => ({ type: "setFlag", flag })));
  runtime.events.on("say", (e) => said.push([e.actor, e.text]));
  runtime.runEffects(effects);
  for (let t = 0; !runtime.state.cutscenes.includes("splitter"); t += STEP) { assert.ok(t < 20000, "die Sequenz beginnt nie"); runtime.tick(STEP); }
  if (skipAt !== undefined) { for (let t = 0; t < skipAt; t += STEP) runtime.tick(STEP); assert.ok(runtime.dispatch({ type: "skip" }).ok); }
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  const { flags, inventory, player, room: at } = runtime.state;
  return { said, end: { flags: [...flags].filter((f) => !f.startsWith("szene.")).sort(), inventory: [...inventory], player: [player.x, player.y, player.facing], at } };
}
const viaGutta = of(GUTTA).verbs!.talk!, viaExaminer = [{ type: "addItem", item: "pruefungsstueck" } as const, ...of("statist-pruefer").give!.pruefungsstueck!];

test("FA-E-41: Der Splitter-Moment sagt die drei Sätze der alten Gespräche in ihrer Reihenfolge, von beiden Auslösern aus mit demselben Ende", () => {
  const a = play(viaGutta), b = play(viaExaminer);
  assert.deepEqual(a.said, [[`figur-${GUTTA}`, "Bestanden. Dein erster Splitter, Vita."], ["player", "Der leuchtet ja!"], [`figur-${GUTTA}`, "Geh zurück in dein Zimmer."]]);
  assert.deepEqual(b.said.slice(-3), a.said);
  assert.deepEqual(a.end, b.end);
  assert.deepEqual(a.end.flags, [...FLAGS, "splitter.aufnahmepruefung", "splitter.gereicht", "tag.abend"].sort());
});

test("FA-E-41: Wer den Splitter-Moment überspringt, hat danach denselben Stand, zu 20 Zeitpunkten", () => {
  const whole = play(viaGutta).end;
  for (let i = 0; i < 20; i++) assert.deepEqual(play(viaGutta, i * 1400).end, whole, `nach ${i * 1.4} s`);
});

const flow = flowsOf(content, "cutscene", "splitter")[0]!, at = (mark: string) => markTime(scene, mark, flow)!;
const vita = scene.plays!.flatMap((p) => (p.do === "figure" && p.who === "player" && p.turn ? [p] : []))[0]!, { mark, keys } = vita.turn as { mark: string; keys: Keys }, turn = (t: number) => valueAt(keys, t - at(mark));
const lamp = world.lights!.splitterstrahl as unknown as { carried: { ahead: number; up: number }; target: [number, number, number]; angle: number };
/** Vitas Mitte, Höhe ihres Kopfs und wie weit vor und neben sich sie den Splitter hebt, gemessen im Spiel */
const [X, Z] = vita.points[0] as [number, number], HEAD = 1.5, REACH = 0.32, SIDE = 0.07;

/** Wo der Schatten ihres Kopfs landet. Blick 0 Grad ist nach rechts, minus heißt zur Kamera. */
function shadow(degrees: number, raise = world.gives.splitter!.raise!.to) {
  const a = (degrees * Math.PI) / 180, far = REACH + lamp.carried.ahead, from = [X + far * Math.cos(a) + SIDE * Math.sin(a), raise + lamp.carried.up, Z - far * Math.sin(a) + SIDE * Math.cos(a)] as const;
  const way = [X - from[0], HEAD - from[1], Z - from[2]] as const, left = -from[0] / way[0], back = way[2] < 0 ? -from[2] / way[2] : Infinity, k = Math.min(left, back);
  return { wall: left < back ? "links" : "hinten", x: from[0] + k * way[0], y: from[1] + k * way[1], z: from[2] + k * way[2] };
}
/** Leeres Putzfeld der linken Wand zwischen zwei Pfeilern, das linke Regal samt Nische. Das Fenster beginnt bei x 3. */
const PLASTER = [2.6, 4.2] as const, SHELF = [0.7, 2.9] as const, CEILING = world.frame.height!;

test("FA-E-41: Vitas Schatten zieht vom linken Regal auf das leere Putzfeld und steht dort still", () => {
  const first = shadow(turn(at("dreht"))), last = shadow(turn(at("dunkel")));
  assert.ok(first.wall === "hinten" && first.x > SHELF[0] && first.x < SHELF[1], JSON.stringify(first));
  assert.ok(last.wall === "links" && last.z > PLASTER[0] && last.z < PLASTER[1], JSON.stringify(last));
  for (let t = at("hell"); t < at("dunkel"); t += 0.1) { const { wall, x, y } = shadow(turn(t)); assert.ok(y > 1.8 && y < CEILING - 0.6 && (wall === "links" || x < SHELF[1]), `${t.toFixed(1)} s: ${wall} ${x.toFixed(1)} ${y.toFixed(1)}`); }
  let still = at("dunkel");
  while (shadow(turn(still - 0.05)).z - last.z > -0.05) still -= 0.05;
  assert.ok(at("dunkel") - still >= 1.5, `steht nur ${(at("dunkel") - still).toFixed(1)} s`);
});

test("FA-E-41: Der Strahl geht erst an, wenn die Übergabe vorbei ist, und ist aus, bevor sie den Splitter einsteckt", () => {
  const { when, drives } = world.signals.splitterstrahl!, off = drives.find((d) => d.do === "light")! as { offMs: number };
  assert.deepEqual(when, { all: [{ flag: "szene.splitter.hell" }, { not: { flag: "szene.splitter.dunkel" } }] });
  assert.ok(at("hell") - at("hat") >= 3.5, `${at("hell") - at("hat")} s nach der Übergabe`);
  assert.ok(at("dunkel") + off.offMs / 1000 <= at("steckt") + 0.05, `${at("dunkel")} und ${off.offMs} ms gegen ${at("steckt")}`);
});
