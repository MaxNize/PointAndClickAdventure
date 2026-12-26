// Sitzende Figuren im Raum (FA-E-51): Der Kern sagt, wer sitzt, der Raum nennt die Maße. Raum, Platz und Sitz stehen hier nur als
// JSON, wie sie ein neuer Raum mitbrächte. Die Figur hat ein echtes Skelett, eine zweite ist grau.
import assert from "node:assert/strict";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { Box3, PerspectiveCamera, Quaternion, Scene, Vector3, type SkinnedMesh } from "three/webgpu";
import { validateContent } from "@engine/core/content/validate.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createActors } from "./actors.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import type { SceneEvents } from "./context.ts";
import type { NightLook } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { composeRooms } from "./room3d.ts";
import { createStage } from "./stage.ts";
import { body, spec } from "./testFigure.ts";

const GAME = path.join(ROOT, "e2e/fixtures/graukasten"), ROOM = "probe-diele", OTHER = "probe-kammer", KEY = "figur-kolben", NEEDED = 1e-6;
const LOOK = { rim: 1, crease: 1 }, NIGHT = { stages: { fremd: LOOK, angesprochen: LOOK, bekannt: LOOK }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;
type Place = { character: string; x: number; y: number; facing: string; walkTo: { x: number; y: number }; verbs: object; rest?: string; visibleIf?: object };
const STAND: Place = { character: "kolben", x: 670, y: 420, facing: "front", walkTo: { x: 640, y: 520 }, verbs: { look: [] }, visibleIf: { flag: "steht" } };
/** Der Sitz liegt 0,8 m neben dem Platz zum Stehen und neben dem Weg */
const SEATED: Place = { character: "kolben", x: 830, y: 300, facing: "back", rest: "hocker", walkTo: STAND.walkTo, verbs: STAND.verbs };
const RESTS = { hocker: { height: 0.4, clear: 0.6, desk: { height: 0.62, edge: 0.2 } } };

const USUAL = { rigged: true, places: [STAND, SEATED], rests: RESTS as object, flags: [] as string[] };
function play(t: TestContext, options: Partial<typeof USUAL> = {}) {
  const { rigged, places, rests, flags } = { ...USUAL, ...options };
  noCanvas(t);
  const files = structuredClone(readContent(path.join(GAME, "content")).files) as Record<string, { characters?: Place[]; startRoom?: string; startSpawn?: string }>, world = structuredClone(readWorld(GAME).files) as Record<string, { rests?: object }>;
  files[`content/rooms/${ROOM}/room.json`]!.characters = places;
  // Dieselbe Figur sitzt auch im zweiten Raum
  files[`content/rooms/${OTHER}/room.json`]!.characters = [{ ...SEATED, x: 700, y: 300 }];
  for (const room of [ROOM, OTHER]) world[`world3d/${room}/base.json`]!.rests = rests;
  const { content, errors } = validateContent(files), { rooms, issues } = composeRooms(world);
  // Das Flag setzt hier nur der Test
  assert.deepEqual([errors.filter((e) => e.code !== "content.flag-never-set"), issues], [[], []]);
  const { root, clips } = body(), figure: LoadedAsset = { root, node: indexNodes(root), clips }, talk = clips[0]!.clone();
  talk.name = "talk"; talk.userData = { steps: [{ t: 0.5, foot: "l" }] }; clips.push(talk);
  // Der Würfel des Testkörpers liegt am Boden. Hier ist er das Becken.
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) (o as SkinnedMesh).geometry.translate(0, 0.62, 0); });
  const assets = new Map(rigged ? [["kolben", figure]] : []);
  const host = createRuntimeHost(createRuntime(content, { room: ROOM, spawn: "start" })), { runtime } = host, steps: string[] = [], events = createEventBus<SceneEvents>();
  for (const flag of flags) runtime.setFlag(flag);
  events.on("footstep", (e) => { if (e.actor === KEY) steps.push(e.actor); });
  const stage = createStage({ scene: new Scene(), content, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), assets: new Map(), onHit: () => undefined });
  const actors = createActors({ host, stage, events, assets, players: ["lio"], figures: new Map(rigged ? [["kolben", spec()]] : []), nightLook: NIGHT, camera: new PerspectiveCamera() });
  stage.setActive(ROOM); stage.show([ROOM, OTHER], { all: true }); actors.reset(ROOM, { player: true }); actors.refresh();
  const view = (room = ROOM) => actors.view(KEY, room)!, bone = (name: string, room = ROOM) => { view(room).root.updateWorldMatrix(true, true); return view(room).root.getObjectByName(name)!; }, at = (name: string, room?: string) => bone(name, room).getWorldPosition(new Vector3());
  /** So hoch über dem Boden liegt das Becken */
  const hip = (room?: string) => at("hips", room).y - view(room).root.position.y, run = (effects: object[]) => { runtime.runEffects(effects as Parameters<typeof runtime.runEffects>[0]); };
  const goal = (p: { x: number; y: number }, room = ROOM) => stage.plan(room).frame.toWorld([p.x, p.y]), off = (p: { x: number; y: number }, room?: string) => goal(p, room).distanceTo(view(room).root.position);
  return { runtime, actors, view, bone, at, hip, run, off, steps, tick: (n = 1) => { for (let i = 0; i < n; i++) { host.runtime.tick(1000 / 60); actors.update(1 / 60); } } };
}
const isSeated = (hip: number) => hip > 0.4 && hip < 0.55, isUp = (hip: number) => hip > 0.55, YAW = (o: { getWorldQuaternion(q: Quaternion): Quaternion }) => { const v = new Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new Quaternion())); return Math.atan2(v.x, v.z); };

const deg = (rad: number) => (rad * 180) / Math.PI;

test("FA-E-51: Raum betreten: Wer einen Ruheplatz hat, sitzt im ersten Bild richtig. Raum und Sitz stehen nur in JSON", (t) => {
  for (const flags of [[], ["steht"]]) {
    const { hip, off, tick, view, run } = play(t, { flags });
    if (flags.length) run([{ type: "clearFlag", flag: "steht" }]); // ein Schnitt: aus dem Stand auf den Sitz
    tick();
    assert.ok(isSeated(hip()), `Becken ${hip()}`);
    assert.ok(off(SEATED) < NEEDED);
    const first = hip(), yaw = view().root.rotation.y;
    tick(60);
    assert.ok(Math.abs(hip() - first) < 0.01 && view().root.rotation.y === yaw, "nichts bewegt sich nach");
  }
});

test("FA-E-51: ein Flag wechselt den Platz: Sie sitzt oder steht im nächsten Bild ganz dort, nie dazwischen", (t) => {
  // Liegt der andere Platz nah, ginge eine Stehende weich hin
  for (const near of [0, 90]) {
    const stand = { ...STAND, x: SEATED.x - (near || 160), y: SEATED.y }, { hip, off, tick, run } = play(t, { places: [stand, SEATED] });
    tick(5);
    run([{ type: "setFlag", flag: "steht" }]); tick();
    assert.ok(isUp(hip()) && off(stand) < NEEDED, `steht: ${hip()}, ${off(stand)} m daneben`);
    run([{ type: "clearFlag", flag: "steht" }]); tick();
    assert.ok(isSeated(hip()) && off(SEATED) < NEEDED, `sitzt: ${hip()}, ${off(SEATED)} m daneben`);
  }
});

test("FA-E-51: Auch am selben Ort zählt nur das Flag, und auf einen anderen Sitz rutscht sie nicht", (t) => {
  const here = play(t, { places: [{ ...STAND, x: SEATED.x, y: SEATED.y, facing: "right" }, SEATED] });
  here.tick(5); const yaw = here.view().root.rotation.y;
  here.run([{ type: "setFlag", flag: "steht" }]); here.tick();
  assert.ok(isUp(here.hip()), "sie sitzt noch");
  here.run([{ type: "clearFlag", flag: "steht" }]); here.tick();
  assert.ok(isSeated(here.hip()) && Math.abs(here.view().root.rotation.y - yaw) < 1e-6, "sie dreht sich im Sitzen zurecht");
  const next = { ...STAND, ...SEATED, x: SEATED.x + 60, visibleIf: { flag: "steht" } }, beside = play(t, { places: [next, SEATED] });
  beside.tick(5); beside.run([{ type: "setFlag", flag: "steht" }]); beside.tick();
  assert.ok(isSeated(beside.hip()) && beside.off(next) < NEEDED, `${beside.off(next)} m neben dem anderen Sitz`);
});

test("FA-E-51: Wechselt das Flag unterwegs, geht sie zu Ende und sitzt mit der letzten Meldung des Kerns", (t) => {
  const { hip, off, tick, run, view, runtime } = play(t, { flags: ["steht"] });
  run([{ type: "walkTo", character: "kolben", x: 500, y: 520 }]);
  tick(20);
  runtime.setFlag("steht", false);
  tick();
  assert.ok(isUp(hip()) && off(SEATED) > 0.5, "geht noch");
  let before = view().root.position.clone();
  for (let i = 0; i < 600 && off(SEATED) > NEEDED; i++) { before = view().root.position.clone(); tick(); }
  assert.ok(isSeated(hip()) && off(SEATED) < NEEDED);
  assert.ok(before.distanceTo(view().root.position) > 1, "der letzte Schritt ist ein Sprung, sie rutscht nicht durch den Raum");
});

test("FA-E-51: Erst walkTo, dann das Flag: In jedem Augenblick des Schritts sitzt sie wie aus dem Stand, die Füße am Boden", (t) => {
  const rests = { hocker: { height: 0.3, clear: 0.6 } }, read = ({ at, view, actors }: ReturnType<typeof play>) => ({ foot: at("foot_l").y - view().root.position.y, bubble: actors.headOf(KEY)!.y }), calm = play(t, { rests });
  calm.tick(5);
  const wanted = read(calm);
  assert.ok(Math.abs(wanted.foot - 0.07) < 0.01, `Knöchel ${wanted.foot}`);
  for (let after = 20; after < 64; after += 4) {
    const late = play(t, { rests, flags: ["steht"] });
    late.run([{ type: "walkTo", character: "kolben", x: 500, y: 520 }]); late.tick(after);
    late.runtime.setFlag("steht", false);
    for (let i = 0; i < 600 && late.off(SEATED) > NEEDED; i++) late.tick();
    late.tick(5);
    const { foot, bubble } = read(late);
    assert.ok(late.off(SEATED) < NEEDED && Math.abs(foot - wanted.foot) < 0.01 && Math.abs(bubble - wanted.bubble) < 0.01, `Flag nach ${after} Bildern: Knöchel ${foot}, Sprechblase ${bubble - wanted.bubble} m daneben`);
  }
});

test("FA-E-51: Ihr einziger Platz ist ein Sitz, und erst ein Flag zeigt sie: Sie sitzt vom ersten Bild an und steht nicht auf der Bank", (t) => {
  const { hip, off, tick, run, view } = play(t, { places: [{ ...SEATED, visibleIf: { flag: "steht" } }] });
  tick(5);
  for (const time of [1, 2]) {
    assert.equal(view().root.visible, false, `${time}. Mal`);
    run([{ type: "setFlag", flag: "steht" }]); tick();
    assert.ok(view().root.visible && isSeated(hip()) && off(SEATED) < NEEDED, `Becken ${hip()}`);
    run([{ type: "clearFlag", flag: "steht" }]); tick();
  }
});

test("FA-E-51: Flag und walkTo im selben Augenblick: Sie steht sofort auf und geht vom Platz zum Stehen los", (t) => {
  const { hip, off, tick, run } = play(t);
  tick();
  run([{ type: "setFlag", flag: "steht" }, { type: "walkTo", character: "kolben", x: 500, y: 520 }]);
  tick();
  assert.ok(isUp(hip()) && off(STAND) < 0.1, `${off(STAND)} m neben dem Platz zum Stehen`);
});

test("FA-E-51: Sie sitzt auch in dem Raum, in dem gerade niemand spielt, während sie im aktuellen woanders steht", (t) => {
  const { hip, tick, run, runtime } = play(t, { flags: ["steht"] });
  run([{ type: "walkTo", character: "kolben", x: 500, y: 520 }]);
  tick(5);
  runtime.setFlag("irgendeins"); // Jede Änderung fragt alle Räume neu
  tick();
  assert.deepEqual([isUp(hip(ROOM)), isSeated(hip(OTHER))], [true, true]);
});

test("FA-E-51: Führt eine Szene sie, steht sie. Danach sitzt sie sofort wieder", (t) => {
  const { hip, off, tick, view, runtime } = play(t), home = view().home!();
  view().place({ ...home, position: home.position.clone().add(new Vector3(0, 0, 0.2)) }, { leads: true });
  runtime.setFlag("irgendeins"); // setzt sie nicht mitten im Bild der Szene hin
  assert.ok(off(SEATED) > 0.1, "bleibt am Ort der Szene");
  tick();
  assert.ok(isUp(hip()));
  view().place(view().home!()); tick();
  assert.ok(isSeated(hip()) && off(SEATED) < NEEDED);
});

test("FA-E-51: Im Sitzen wendet sich nur der Oberkörper, zum Sprecher und bei `face` bis 45°", (t) => {
  const { bone, tick, run, view } = play(t, { rests: { hocker: { ...RESTS.hocker, turn: 20 } } });
  tick();
  const hips = YAW(bone("hips")), head = () => Math.abs(deg(YAW(bone("head")) - hips)), body = () => Math.abs(deg(YAW(bone("hips")) - hips)), shin = bone("shin_l").getWorldPosition(new Vector3());
  assert.ok(head() < 2, "geradeaus");
  run([{ type: "face", character: "kolben", facing: "front" }]); tick(90);
  assert.ok(head() > 35 && head() < 46, `Kopf ${head()}`);
  run([{ type: "face", character: "kolben", facing: "back" }]); tick(120);
  assert.ok(head() < 2, `wieder geradeaus: ${head()}`);
  const { position } = view().root, side = hips + Math.PI / 2;
  view().lookAt(new Vector3(position.x + 3 * Math.sin(side), position.y + 1, position.z + 3 * Math.cos(side))); tick(90);
  assert.ok(head() > 60, `sieht zur Seite: ${head()}`);
  assert.ok(body() < 0.5 && shin.distanceTo(bone("shin_l").getWorldPosition(new Vector3())) < 0.002, "Becken und Beine bleiben");
});

test("FA-E-51: Sprechblase, Augen und Klickkörper sinken mit dem Kopf und kommen beim Aufstehen zurück", (t) => {
  for (const rigged of [true, false]) {
    const { actors, at, tick, run, view } = play(t, { rigged }), target = () => { const { min, max } = new Box3().setFromObject(actors.targets()[0]!); return max.y - min.y; };
    const read = () => { tick(); return { bubble: actors.headOf(KEY)!.y, eyes: (view() as unknown as { eyes: number }).eyes, target: target(), head: rigged ? at("head").y : 0 }; };
    const seated = read();
    run([{ type: "setFlag", flag: "steht" }]);
    const up = read(), drop = up.bubble - seated.bubble;
    assert.ok(drop > 0.05, `${drop}`);
    assert.ok(Math.abs(up.target - seated.target - drop) < 1e-6, "der Klickkörper wird um dasselbe niedriger");
    assert.ok(Math.abs(up.eyes - seated.eyes - drop) < 1e-6, "die Augen sinken mit");
    if (rigged) assert.ok(Math.abs(up.head - seated.head - drop) < 0.05, `Kopf ${up.head - seated.head}, gerechnet ${drop}`);
  }
});

test("FA-E-51: Sitzende machen keine Schritte, auch nicht in einem Clip mit Schritten", (t) => {
  const { steps, tick, view, run } = play(t);
  view().setActivity("talk"); tick(120);
  assert.deepEqual(steps, []);
  run([{ type: "setFlag", flag: "steht" }]); tick(120);
  assert.ok(steps.length > 0, "im Stehen schon");
});

test("FA-E-51: Ohne `rest` am Platz bewegt sich kein Gelenk anders, auch wenn der Raum Ruheplätze hat", (t) => {
  const joints = (options: object) => {
    const { runtime, tick, view, run } = play(t, options), out: number[] = [];
    run([{ type: "walkTo", character: "kolben", x: 500, y: 520 }]);
    for (let i = 0; i < 90; i++) { if (i === 60) view().setActivity("talk"); if (i === 70) runtime.setFlag("steht", true); tick(); view().root.updateWorldMatrix(true, true); view().root.traverse((o) => { out.push(...o.matrixWorld.elements); }); }
    return out;
  };
  const places = [{ character: "kolben", x: 670, y: 420, facing: "back", walkTo: STAND.walkTo, verbs: STAND.verbs }], [none, some] = [joints({ places, rests: { frei: { height: 0.5 }, hocker: { height: 0.4 } } }), joints({ places, rests: { hocker: RESTS.hocker } })];
  assert.equal(none.filter((v, i) => v !== some[i]).length, 0);
  assert.ok(none.length > 1000);
});
