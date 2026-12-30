// Lauf und Netze einer Auflösung an einem kleinen Raum mit echter Bibliothek (FA-E-91). Mit ganzer Bühne: features/director/dissolveRooms.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Object3D, type Material } from "three/webgpu";
import { frontAt, readDissolve } from "../materials/dissolveState.ts";
import { createLibrary } from "../materials/library.ts";
import type { DissolveStuff } from "./dissolveSchema.ts";
import { createDissolves } from "./dissolves.ts";
import type { Room3D } from "./schema.ts";

const STAUB: DissolveStuff = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 1, size: [0.002, 0.007], fall: 1, wind: [0, 0] }, cloud: 0.3 };
const SEC = 10, STEPS = [0.15, 0.5, 1];

/** Zwei Kisten (Mitte 0 und 2 m, Kante 1 m) in einem verschobenen, gedrehten Raum. `f1`, `f2`, `f3` lösen sie zu 15 %, 50 % und ganz auf. */
function crates({ from = "oben" as "oben" | "unten" | string[], calm = (): boolean => false, stuff = "staub", changes = false } = {}) {
  const library = createLibrary(), base = new Group(), root = new Group(), lamp = new Object3D();
  base.position.set(5, 0, 2); base.rotation.y = 1; lamp.position.y = 2.5;
  const put = (y: number, name: string) => { const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicNodeMaterial({ name })); mesh.position.y = y; root.add(mesh); return mesh; };
  const low = put(0, "mat:stein"), high = put(2, "mat:messing"), grey = put(1, "grau");
  root.add(lamp); base.add(root); library.apply(root);
  if (changes) { (low as Mesh).material = library.changing("stein"); low.userData.change = 1; } // wie createChange (changes.ts), das läuft im Raum zuerst
  const before = low.material, room = {
    id: "probe", parts: {}, dissolves: { kiste: { asset: "kiste", to: "staub", from, sec: SEC } },
    signals: Object.fromEntries(STEPS.map((share, i) => [`s${i}`, { when: { flag: `f${i + 1}` }, drives: [{ do: "dissolve", dissolve: "kiste", share }] }])),
  } as unknown as Room3D;
  const dissolves = createDissolves(room, new Map([[stuff, STAUB]]), { calm, base, node: (n) => (n === "anchor:lampe" ? lamp : undefined), asset: () => root, material: (name, _, changed) => library.dissolving(name, changed), changed() {} });
  const sync = (...flags: string[]) => dissolves.sync({ flags: new Set(flags), inventory: new Map() });
  const wait = (sec: number, each: (level: number) => void = () => {}) => { for (let i = 0; i < Math.round(sec * 50); i++) { dissolves.apply(0.02); each(dissolves.levelOf("kiste")); } };
  return { dissolves, sync, wait, root, low, high, grey, before, library, level: () => dissolves.levelOf("kiste"), run: readDissolve(low).run };
}
const near = (found: number, wanted: number, what = "") => assert.ok(Math.abs(found - wanted) < 1e-6, `${what} ${found} statt ${wanted}`);

test("FA-E-91: In Stufen läuft die Front ohne Halt und Sprung weiter, im Tempo des ganzen Wegs", () => {
  const { sync, wait, level, dissolves } = crates();
  sync("f1"); wait(3); near(level(), 0.15, "erste Stufe");
  assert.equal(dissolves.running, false);
  let last = level(), most = 0;
  const steady = (now: number) => { most = Math.max(most, now - last); last = now; };
  sync("f1", "f2"); wait(2, steady); near(level(), 0.35, "unterwegs");
  sync("f1", "f2", "f3"); wait(3, steady); near(level(), 0.65, "nach dem dritten Flag");
  assert.ok(most < 0.0021, `Sprung um ${most}`);
  wait(4, steady); near(level(), 1, "am Ende");
});

test("FA-E-91: „Bewegung verringern“: Ganz weg blendet ohne Front in 1 s aus, eine Teilstufe springt", () => {
  const { sync, wait, level, run, root, low } = crates({ calm: () => true });
  sync("f2"); wait(0.02); near(level(), 0.5, "Teilstufe");
  sync("f2", "f3");
  wait(0.5); near(run.fade, 0.5, "halb ausgeblendet"); near(level(), 0.5, "die Front steht");
  near(low.userData.gone as number, 1, "der Schatten erfährt es");
  assert.equal(root.visible, true);
  wait(0.52);
  assert.deepEqual([level(), root.visible], [1, false]);
});

test("FA-E-91: Die Front beginnt vor dem Modell und endet dahinter, von oben, von unten und von einem Knoten aus", () => {
  for (const [from, start, end] of [["oben", -2.5, 0.5], ["unten", -0.5, 2.5], [["anchor:lampe"], 0, Math.hypot(3, 0.5, 0.5)]] as const) {
    const { run } = crates({ from: from as never });
    near(run.end, end, `${from}: Ende`);
    if (typeof from === "string") near(run.start, start, `${from}: Anfang`);
    run.level = 0; assert.ok(frontAt(run).line < run.start, "heil");
    run.level = 1; assert.ok(frontAt(run).line > run.end, "weg");
  }
});

test("FA-E-91: Nur Netze der Bibliothek tragen die Fassung zum Auflösen, und beim Abbau bekommen sie ihr Material zurück", () => {
  const { low, high, grey, before, library, dissolves } = crates();
  assert.ok(low.material === library.dissolving("stein") as Material && high.material === library.dissolving("messing") as Material);
  assert.equal((grey.material as Material).name, "grau");
  dissolves.dispose();
  assert.equal(low.material, before);
  assert.equal(low.userData.dissolve, undefined);
});

test("FA-E-91: Was sich auch verwandelt, löst sich genauso auf und bekommt danach die Fassung zum Verwandeln zurück", () => {
  const { low, high, library, dissolves, run } = crates({ changes: true });
  assert.ok(low.material === library.dissolving("stein", true) as Material && high.material === library.dissolving("messing") as Material);
  near(run.end, 0.5, "die untere Kiste zählt zum Weg");
  dissolves.dispose();
  assert.equal(low.material, library.changing("stein"));
});

test("FA-E-91: Fehlt der Stoff, verschwindet das Modell am Ende trotzdem", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const { sync, wait, root } = crates({ stuff: "anderer" });
  assert.match(String(warn.mock.calls[0]?.arguments[0]), /^dissolve\.look-unknown/);
  sync("f3"); wait(SEC - 1); assert.equal(root.visible, true);
  wait(1.1); assert.equal(root.visible, false);
});

test("FA-E-91: Ein festgehaltener Stand gilt, bis er wieder frei ist", () => {
  const { dissolves, wait, level, root } = crates();
  dissolves.force("kiste", 0.4); wait(1); near(level(), 0.4);
  dissolves.force("kiste", 1); wait(0.02); assert.equal(root.visible, false);
  dissolves.force("kiste", undefined); wait(0.02); assert.deepEqual([level(), root.visible], [0, true]);
  assert.throws(() => dissolves.force("fehlt", 1), /Es gibt: kiste/);
});

test("FA-E-77: „Bewegung verringern“: Die Figur blendet ohne Front in 1 s aus, so lange bleibt sie, und ihr Ende kommt einmal", () => {
  const heap = new Group(), place = { calm: () => true, base: new Group(), node: () => undefined, asset: () => heap, material: () => { throw new Error("kein Modell"); }, changed() {} };
  const room = { id: "probe", parts: {}, dissolves: { mann: { actor: "mann", to: "staub", from: "oben", sec: SEC, leaves: "haufen" } }, signals: { weg: { when: { flag: "weg" }, drives: [{ do: "dissolve", dissolve: "mann" }] } } } as unknown as Room3D;
  const dissolves = createDissolves(room, new Map([["staub", STAUB]]), place), state = { flags: new Set<string>(), inventory: new Map() }, shown: number[][] = [], gone: string[] = [];
  dissolves.figures.get("mann")!.wear(({ level, fade }) => shown.push([level, +fade.toFixed(2)])); dissolves.onGone((who) => gone.push(who));
  dissolves.sync(state); dissolves.apply(0.02);
  assert.deepEqual([dissolves.holds("mann", state), heap.visible], [false, false]);
  state.flags.add("weg");
  assert.equal(dissolves.holds("mann", state), true, "schon vor dem Abgleich");
  dissolves.sync(state);
  for (let i = 0; i < 25; i++) dissolves.apply(0.02);
  assert.deepEqual([shown.at(-1), dissolves.holds("mann", state), gone.length, heap.visible, +heap.scale.y.toFixed(2)], [[0, 0.5], true, 0, true, 0.5]);
  for (let i = 0; i < 40; i++) dissolves.apply(0.02);
  assert.deepEqual([shown.at(-1), dissolves.holds("mann", state), gone, heap.visible, heap.scale.y], [[1, 1], false, ["mann"], true, 1]);
});
