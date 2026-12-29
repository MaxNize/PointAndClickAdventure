// Zeitspiele in einem erfundenen Raum (FA-E-63, FA-E-64): Alles kommt aus Daten, kein Code kennt Raum oder Rätsel.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Vector3, type Object3D } from "three/webgpu";
import type { StageRoom } from "../../world/stage.ts";
import { timingView } from "../../world/timingSchema.ts";
import { METERS_PER_UNIT } from "../../world/roomShape.ts";
import { createDesk } from "../director/desk.ts";
import { callName, createTimingCalls, timingCalls } from "./calls.ts";
import { timingSource } from "./source.ts";
import { fakeSource, openBeat, openCall } from "./testTiming.ts";
import { createTimingView, type ViewContext } from "./view.ts";

const ROUND = { slotMs: 1000, slots: "x-", listen: 1, times: 2 };
const near = { view: "nah", wide: 15, sec: 2, exposure: 0.5, lagMs: 20, look: "kettle", nodes: { skin: "pivot:suppe", streaks: "pivot:fett", foam: "part:haube", paddle: "kelle" } };
const TIMINGS = {
  takt: timingView.parse({ ...near, talk: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 }, thin: { qualm: 0.2 }, rounds: [{ phase: "blubbern", bubbles: ["pivot:blase"] }] }),
  ruf: timingView.parse({ ...near, hide: ["player", "koch"], quiet: ["blubbern"], stir: { turnSec: 2, startSec: 0.3, swapSec: 0.5 }, acts: { schief: { turnSec: 1, tool: "tin" } } }),
};
const ball = (name: string) => { const material = new MeshBasicNodeMaterial(); material.name = `topf:${name}`; return new Mesh(new BoxGeometry(0.1, 0.1, 0.1), material); };

function kitchen(specs = { takt: { foam: 4 }, ruf: { foam: 3 } } as Record<string, { foam: number }>, wood = "kelle") {
  const pot = new Group(), nodes = new Map<string, Object3D>(), paddle = ball(wood), steered = new Map<string, () => { turns: number }>(), marks = new Map<string, readonly string[]>();
  for (const name of ["pivot:suppe", "pivot:fett", "part:haube", "pivot:blase"]) { const o = new Group(); o.name = name; o.add(ball("x")); nodes.set(name, o); pot.add(o); }
  pot.add(paddle);
  const people = new Map(["player", "figur-koch"].map((key) => [key, { root: new Group() }]));
  const drives = { thin: new Map<string, number>(), phase: () => ({ turns: 0.5, level: 1, epoch: 0 }), steer(phase: string, lead?: () => { turns: number }) { if (lead) steered.set(phase, lead); else steered.delete(phase); } };
  const room = { id: "kueche", node: (n: string) => nodes.get(n), drives, frame: { toWorld: ([x, y]: [number, number], h: number) => new Vector3(x * METERS_PER_UNIT, h, y * METERS_PER_UNIT) }, group: new Group(), world: { timings: TIMINGS, phases: { blubbern: { rpm: 30 } }, cameras: { nah: { position: [0, 1, 3], target: [0, 1, 0], fov: 30 } } } } as unknown as StageRoom;
  const src = fakeSource(specs as never), host = { clock: 0 }, desk = createDesk(() => ({ position: new Vector3(0, 0, 9), target: new Vector3(), fov: 40 }));
  const ctx = { host, actor: (key: string) => people.get(key), stage: { active: room, library: () => ({ get: () => new MeshBasicNodeMaterial() }), marks: { set: (id: string, list: readonly string[]) => void marks.set(id, list) } } } as unknown as ViewContext;
  const made = createTimingView(ctx, desk, room, src);
  const step = (sec = 0.05) => { host.clock += sec * 1000; for (const lead of steered.values()) lead(); made?.update(sec); return desk.update(sec); };
  return { made, src, step, desk, drives, steered, marks, pot, paddle, people, nodes };
}

test("FA-E-63: Kennt der Kern keine Zeitspiele, entsteht nichts, und der Raum bleibt, wie er ist", () => {
  const { made, pot } = kitchen({});
  assert.equal(made, undefined);
  assert.equal(pot.children.length, 5);
  const today = timingSource({ state: {}, content: {}, events: { on: () => () => undefined } });
  assert.deepEqual([today.open, today.spec("takt")], [undefined, undefined]);
});

test("FA-E-63: Ein Raum mit anderen Knoten zeigt sein Zeitspiel allein aus Daten und sieht danach aus wie vorher", () => {
  const k = kitchen(), look = () => [k.paddle.visible, k.nodes.get("pivot:suppe")!.children[0]!.visible, k.drives.thin.size, k.steered.size, k.desk.owner];
  const before = look();
  k.step();
  assert.deepEqual(look(), before, "ohne offenes Spiel ist nichts zu sehen");
  k.src.open = openBeat(ROUND, { phase: "before" });
  assert.equal(k.step().position.z, 5, "Ansicht für die Sätze davor");
  assert.equal(k.drives.thin.size, 0);
  k.src.open = openBeat(ROUND, { run: 2 });
  k.step(); assert.equal(k.step().exposure, 0.5);
  assert.deepEqual(look(), [false, false, 1, 1, "zeitspiel"]);
  assert.deepEqual([k.drives.thin.get("qualm"), k.marks.get("takt")], [0.2, ["play"]]);
  k.src.open = openBeat(ROUND, { run: 2, phase: "solved" });
  assert.ok(k.step().position.z < 5, "zwischen den Runden bleibt die Kamera am Topf");
  k.src.open = undefined; k.step();
  assert.deepEqual(look(), before);
  assert.deepEqual(k.marks.get("takt"), []);
  k.made!.dispose();
  assert.equal(k.pot.children.length, 5, "räumt alles ab");
});

test("FA-E-63: Der Schaum steigt mit jedem Fehler bis zur Grenze des Spiels, beim Überkochen ganz und sinkt dann", () => {
  const k = kitchen(), foam = () => k.pot.getObjectByName("zeitspiel-schaum") as Mesh, width = () => { foam().geometry.computeBoundingSphere(); return foam().visible; };
  const wait = (sec: number) => { for (let t = 0; t < sec; t += 0.05) k.step(); };
  k.src.open = openBeat(ROUND); wait(1);
  assert.equal(width(), false);
  k.src.open = openBeat(ROUND, { faults: 1 }); wait(1);
  assert.equal(foam().visible, true);
  k.src.open = openBeat(ROUND, { phase: "boiled" }); wait(2);
  assert.equal(foam().visible, true);
  wait(3);
  assert.equal(foam().visible, false, "zu den Sätzen danach ist er wieder unten");
});

test("FA-E-64: Beim Zuschauen sind Figuren am Topf nur in der nahen Ansicht weg, der andere Löffel kommt erst mit dem Fehler", () => {
  const k = kitchen(), tin = () => k.pot.getObjectByName("zeitspiel-zinn")!.visible, seen = () => [...k.people.values()].map((p) => p.root.visible);
  k.src.open = openCall({ phase: "before" }); k.step();
  assert.deepEqual(seen(), [true, true]);
  k.src.open = openCall(); for (let i = 0; i < 60; i++) k.step();
  assert.deepEqual([seen(), tin()], [[false, false], false]);
  assert.equal(k.steered.get("blubbern")!().turns, 1, "die Blasen schweigen nach ihrem Durchgang");
  k.src.open = openCall({ call: { act: "schief", wrong: true, shownAt: 3150 } }); for (let i = 0; i < 40; i++) k.step();
  assert.deepEqual([tin(), k.marks.get("ruf")], [true, ["play", "schief"]]);
  k.src.open = undefined; k.step();
  assert.deepEqual([seen(), tin(), k.steered.size], [[true, true], false, 0]);
});

test("FA-E-63: Ein Treffer lässt am Ort der Blase Ringe laufen, ein Fehler nicht", () => {
  const k = kitchen(), rings = () => k.pot.getObjectByName("zeitspiel-kessel")!.children.filter((c) => c.visible && c.scale.x < 0.2 && c.position.x === 0.3);
  k.nodes.get("pivot:blase")!.position.x = 0.3;
  k.src.open = openBeat(ROUND, { at: 2000 }); k.step();
  k.src.judge({ timing: "takt", round: 0, verdict: "miss", beat: 1 }); k.step();
  assert.equal(rings().length, 0);
  k.src.judge({ timing: "takt", round: 0, verdict: "hit", beat: 1 }); k.step();
  assert.ok(rings().length > 0);
});

test("FA-E-63, FA-E-64: Je Wertung und je sichtbarem Fehler genau ein Zuruf, und nur diese kennt die Prüfung", () => {
  const src = fakeSource(), said: string[] = [], calls = createTimingCalls(src, (name) => said.push(name));
  src.judge({ timing: "takt", round: 0, verdict: "hit", beat: 1 });
  for (let i = 0; i < 5; i++) calls.update();
  src.open = openCall({ at: 3000, call: { act: "schief", wrong: true, shownAt: 3150 } }); calls.update();
  assert.deepEqual(said, ["takt-hit"], "der Übergang ist noch nicht zu sehen");
  src.open = openCall({ at: 3200, call: { act: "schief", wrong: true, shownAt: 3150 } }); for (let i = 0; i < 5; i++) calls.update();
  src.open = openCall({ at: 9000 }); calls.update();
  src.open = openCall({ at: 9500, call: { act: "schief", wrong: true, shownAt: 9400 } }); calls.update();
  assert.deepEqual(said, ["takt-hit", "ruf-schief", "ruf-schief"]);
  const known = timingCalls({ timings: TIMINGS });
  for (const name of [...said, callName("ruf", "boiled")]) assert.ok(known.includes(name), name);
  calls.dispose(); src.judge({ timing: "takt", round: 0, verdict: "hit" });
  assert.equal(said.length, 3);
});

test("FA-E-63: Fehlt das Rührholz, meldet die Konsole es einmal mit Code, und der Raum bleibt spielbar", (t) => {
  const log = t.mock.method(console, "error", () => undefined), k = kitchen(undefined, "stein");
  assert.equal(log.mock.callCount(), 1);
  assert.match(String(log.mock.calls[0]!.arguments[0]), /^room3d\.timing-node: /);
  k.src.open = openBeat(ROUND); k.step();
  assert.deepEqual([k.desk.owner, k.steered.size, k.paddle.visible], [undefined, 0, true]);
});

test("FA-E-63: Zeitspiele sind eine Szene der Regie und kein eigenes Paket, sonst startet das Spiel im Browser nicht", () => {
  const root = new URL("../", import.meta.url), packs = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(new URL(`${d.name}/index.ts`, root))).map((d) => d.name);
  assert.ok(packs.length > 5);
  for (const name of packs) assert.match(readFileSync(new URL(`${name}/index.ts`, root), "utf8"), /export default|default as|as default/, name);
});
