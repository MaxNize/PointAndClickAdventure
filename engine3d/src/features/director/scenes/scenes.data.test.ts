// Ein ganzes Testspiel mit Szenen, nur aus JSON (NF-W-01): e2e/fixtures/szenen. Dazu jede Szene jedes Spiels: Die Kamera kommt nie in
// eine Wand, einen Kasten oder eine Figur.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { BoxGeometry, Mesh, MeshBasicNodeMaterial, type Object3D } from "three/webgpu";
import { playStep } from "@engine/core/walkthrough/settle.ts";
import type { Walkthrough } from "@engine/core/walkthrough/steps.ts";
import { ROOT } from "../../../../tools/lib/alias.mjs";
import { GAMES } from "../../../../tools/lib/games.mjs";
import { checkDoors } from "../../../world/doorChecks.ts";
import { checkGrey } from "../../../world/greyChecks.ts";
import type { Block, BlockRoom } from "../../../world/gameExtras.ts";
import { loadGame } from "../../../world/loadGame.ts";
import { checkRoom } from "../../../world/roomChecks.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import { playWorld } from "../../../world/testPassages.ts";
import { checkScenes } from "./check.ts";
import { closest, CLEAR, nearestSolid, offBody, solidsIn, type Near } from "./testClear.ts";
import { createFakeGpu } from "../../../../tools/lib/fakeGpu.ts";
import { settleShaders } from "../../../render/sameShaders.ts";
import { createRoomExit } from "../../../world/roomExit.ts";
import { direct } from "./testScenes.ts";

const SZENEN = { content: "e2e/fixtures/szenen/content", world: "e2e/fixtures/szenen/world3d" }, EMPFANG = "probe-empfang", LAGER = "probe-lager";
const load = (dirs: typeof SZENEN) => { const game = loadGame(dirs); assert.deepEqual([game.errors, game.issues, game.world.issues], [[], [], []]); return game; };
type Context = { after(fn: () => void): void };
/** Ohne ein einziges Modell, überall Graukästen */
const start = (t: Context, { content, worlds }: ReturnType<typeof load>) => playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] });

test("FA-E-41: Das Testspiel besteht die Prüfung und nutzt jedes Element einmal, ohne eigenen Code", () => {
  const { content, rooms, worlds } = load(SZENEN), defs = new Map([...content.rooms].map(([id, r]) => [id, r.def]));
  const issues = [...checkScenes(rooms, content), ...checkDoors(worlds, defs), ...[...rooms].flatMap(([id, r]) => [...checkRoom(r, defs.get(id)!), ...checkGrey(r, defs.get(id)!)])];
  assert.deepEqual(issues.filter((i) => i.level === "error"), []);
  const scenes = [...worlds.values()].flatMap((w) => Object.values(w.scenes)), plays = scenes.flatMap((s) => s.plays ?? []), gives = [...worlds.values()].flatMap((w) => Object.values(w.gives));
  assert.deepEqual([...new Set(scenes.map((s) => s.on))].sort(), ["cutscene", "dialog"]);
  assert.deepEqual([...new Set(plays.map((p) => p.do))].sort(), ["door", "figure", "text"], "`own` ist eigener Code und gehört deshalb nicht hierher");
  const used = { schnitt: scenes.some((s) => s.shots.some((x) => x.how === "schnitt")), marke: scenes.some((s) => s.marks), ansicht: scenes.some((s) => s.shots.some((x) => typeof x.path === "string")), blick: scenes.some((s) => s.look?.exposure) && scenes.some((s) => s.look?.letterbox), ohneLinie: plays.some((p) => p.do === "text" && p.line === false), bleibt: scenes.some((s) => s.back === "stay"), uebergabe: gives.some((g) => g.to && g.held && g.offers && g.given), getragen: gives.some((g) => !g.to),
    gehoben: gives.some((g) => g.raise), gedreht: plays.some((p) => p.do === "figure" && p.turn), licht: [...rooms.values()].some((r) => Object.values(r.room.lights).some((l) => l.carried)) };
  assert.deepEqual(Object.entries(used).filter(([, on]) => !on), []);
  const files = fs.readdirSync(path.join(ROOT, "e2e/fixtures/szenen"), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.extname(f.name));
  assert.deepEqual([...new Set(files)], [".json"]);
});

test("FA-E-41: Das Beispiel in der Anleitung ist die Datei des Testspiels", () => {
  const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8").replaceAll("\r\n", "\n"), [, example] = /^```json\n([^]*?)^```/m.exec(read("docs/szene-bauen.md"))!;
  assert.equal(example, read(`${SZENEN.world}/${EMPFANG}/szenen.json`));
});

/** Spielt den Lösungsweg. In der Zeit dazwischen klickt jemand alle `pace` Sekunden weiter. */
function playThrough(t: Context, pace: number) {
  const loaded = load(SZENEN), world = start(t, loaded), game = direct(t, world), { runtime, stage, actors } = game, { steps } = loaded.files["content/walkthrough.json"] as Walkthrough;
  const people = ["player", "figur-cognitio-gutta-professor"], seen = new Set<string>(), carried = new Set<string>(), failed: string[] = [], shown = new Set<string>();
  let worst: Near & { scene?: string } = { what: "nichts", off: Infinity };
  runtime.events.on("error", (e) => failed.push(e.code));
  /** Was der Kamera in diesem Bild am nächsten ist */
  const nearNow = (): Near => {
    const room = stage.active, at = game.camera.position, bodies = people.flatMap((key) => { const body = actors.view(key, room.id)?.root; return body?.visible ? [{ key, body }] : []; });
    const all = [nearestSolid(at, game.camera.getWorldDirection(at.clone()), solidsIn(stage.scene, new Set<Object3D>(bodies.map((b) => b.body)))), ...bodies.map(({ key, body }) => ({ what: key, off: offBody(at, body.position) }))];
    return all.reduce((a, b) => (b.off < a.off ? b : a));
  };
  const look = () => {
    const { state } = runtime, id = state.dialog?.dialog ?? state.cutscenes.at(-1), room = stage.active;
    for (const l of game.texts().filter((x) => x.share > 0.9).flatMap((x) => x.lines).filter((x) => x.share > 0.9)) shown.add(l.text);
    if ([...room.given.values()].some((o) => o.visible)) carried.add(room.id);
    if (id === undefined || !room.world.scenes[id] || game.visible().length > 1) return;
    seen.add(id);
    const near = nearNow();
    if (near.off < worst.off) worst = { ...near, scene: id };
  };
  const busy = () => { const { dialog, cutscenes, speech, player } = runtime.state; return Boolean(dialog ?? speech) || cutscenes.length + player.path.length > 0 || game.visible().length > 1; };
  /** Spielt weiter, bis 1,5 s lang nichts mehr geschieht */
  const rest = () => {
    let idle = 0;
    for (let i = 1; i < 60 * 60 && idle < 90 && !runtime.state.ended; i++) {
      game.step(); look();
      idle = busy() ? 0 : idle + 1;
      if (runtime.state.dialog && i % Math.round(pace * 60) === 0) runtime.dispatch({ type: "skip" });
    }
  };
  /** Beim Warten im Weg (`wait`) und im Zeitspiel laufen auch Bild und Szene mit. */
  const watched = { state: runtime.state, content: runtime.content, events: runtime.events, dispatch: runtime.dispatch, tick() { game.step(); look(); } };
  for (const step of steps) {
    assert.ok(playStep(watched, step, { tickMs: 1000 / 60 }).ok, JSON.stringify(step));
    rest();
  }
  return { ended: runtime.state.ended, failed, seen: [...seen], shown: [...shown], carried: [...carried], worst };
}
for (const pace of [0.3, 3, 20]) test(`FA-E-41: Der Lösungsweg des Testspiels zeigt jede Szene, mit einem Klick alle ${pace} s`, (t) => {
  const { worst, ...rest } = playThrough(t, pace);
  assert.deepEqual(rest, { ended: true, failed: [], seen: ["probe-ankunft", "probe-pulver", "probe-ende"], shown: ["Der Empfang", "Am Morgen", "Ende"], carried: [EMPFANG, LAGER] });
  assert.ok(worst.off >= CLEAR, `${worst.scene}: ${worst.off.toFixed(2)} m vor „${worst.what}“`);
});

/** Szenen einer Schicht im Raum des Grundspiels zählen mit, dessen eigene kommen mit ihm dran. */
const isOwn = ({ own, world }: ReturnType<typeof load>, room: string, scene: string) => own.has(room) || scene in ((world.ownFiles[`world3d/${room}/szenen.json`] as { scenes?: object } | undefined)?.scenes ?? {});
/** Szenen, deren Kamera zu nah an etwas kommt */
/** Die Ankunft im Zimmer beginnt 23 cm über den Dielen, auf der Höhe des Lichtspalts unter der Tür. So ist sie abgenommen. */
const LOW: Readonly<Record<string, number>> = { ankunft: 0.22 };
function tooNear(t: Context, game: ReturnType<typeof load>, edit: (scenes: Record<string, Scene>) => void = () => {}) {
  const { stage, actors } = start(t, game), found: string[] = [];
  let count = 0;
  for (const room of stage.rooms.values()) {
    const scenes = structuredClone(room.world.scenes);
    edit(scenes);
    stage.setActive(room.id); stage.show([room.id]);
    // Figuren zählen dort, wo die Szene sie hinstellt.
    const bodies = ["player", ...(room.def.characters ?? []).map((c) => `figur-${c.character}`)].flatMap((key) => actors.view(key, room.id)?.root ?? []), solids = solidsIn(stage.scene, new Set<Object3D>(bodies));
    for (const [id, scene] of Object.entries(scenes).filter(([id]) => isOwn(game, room.id, id))) { count++; const { what, off } = closest(id, scene, room, solids, game.content); if (off < (LOW[id] ?? CLEAR)) found.push(`${id}: ${what}`); }
  }
  return { count, found };
}
for (const [name, dirs] of Object.entries({ ...GAMES, testspiel: SZENEN })) test(`FA-E-41: Die Kamera kommt in keiner Szene in eine Wand, einen Kasten oder eine Figur, ${name}`, (t) => {
  const { count, found } = tooNear(t, load(dirs));
  assert.deepEqual(found, []);
  if (name === "testspiel") assert.equal(count, 3);
});
test("FA-E-41: Gegenprobe: Kamera in der Wand, im Kasten und in der Figur fallen auf", (t) => {
  const at = (x: number, y: number, z: number, target: [number, number, number] = [2.5, 1.2, 1.5]) => tooNear(t, load(SZENEN), (scenes) => { if (scenes["probe-pulver"]) scenes["probe-pulver"].shots = [{ path: [{ t: 0, position: [x, y, z], target, fov: 30 }] }]; }).found;
  assert.deepEqual(at(3.2, 1.5, 2.4), ["probe-pulver: cognitio-gutta-professor"]);
  assert.equal(at(0.9, 0.7, 1.3).length, 1, "neben dem Pult der Glocke");
  assert.equal(at(0.1, 1.5, 2, [0.3, 1.2, 0.5]).length, 1, "10 cm neben der Wand, Blick daran entlang");
  assert.deepEqual(at(0.1, 1.5, 3), [], "mit dem Rücken zur Wand sieht man sie nicht");
  assert.deepEqual(at(2.5, 1.5, 3.4), []);
});

for (const keeps of [true, false]) test(`FA-E-41: Dreimal kommen und gehen, mit Baustein und Übergabe: ${keeps ? "Ab dem zweiten Mal entsteht kein Programm neu, und nichts bleibt liegen" : "Gegenprobe: Bleibt der Baustein liegen, fällt es auf"}`, async (t) => {
  t.mock.method(console, "error", () => {});
  const gpu = await createFakeGpu(), loaded = load(SZENEN), log = { built: 0, gone: 0 };
  settleShaders(gpu.renderer);
  const world = playWorld(t, { content: loaded.content, worlds: loaded.worlds, assets: new Map(), players: ["vita"], scene: gpu.scene }), { stage, actors, runtime } = world;
  const create = ({ group, prepare }: BlockRoom): Block => { const mesh = new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial({ transparent: true })); log.built++; mesh.frustumCulled = false; group.add(mesh); prepare(mesh); return { update() {}, dispose() { log.gone++; if (keeps) mesh.geometry.dispose(); else gpu.scene.add(mesh); } }; };
  const game = direct(t, world, { specs: { probe: { room: LAGER, story: "FA-E-41", curves: {} } }, create: { probe: create } }), exit = createRoomExit(stage, gpu.renderer, { features: { leave: (id) => game.leave(id) }, actors });
  // Das Pulver ist schon in ihrer Hand, wenn der Raum kommt.
  runtime.runEffects([{ type: "setFlag", flag: "probe.pulver" }]);
  const show = (rooms: string[]) => { stage.show(rooms); game.step(); }, go = () => { show([EMPFANG]); exit.leave(LAGER); gpu.draw(); };
  const come = async () => { stage.add(LAGER, new Map()); actors.enter(LAGER, new Map()); game.enter(LAGER); stage.show([EMPFANG, LAGER], { all: true }); await gpu.compile(); game.warmed(LAGER); show([EMPFANG, LAGER]); gpu.draw(); gpu.draw(); };
  go(); await gpu.compile(); gpu.draw();
  const visits: { made: { pipelines: number; modules: number; nodes: number }; live: object }[] = [];
  for (let i = 0; i < 3; i++) { const made = await gpu.count(come); assert.ok(stage.room(LAGER).given.get("pulver")); go(); visits.push({ made, live: { ...gpu.live } }); }
  const [first, ...later] = visits;
  if (!keeps) { assert.notDeepEqual(later[1]!.live, later[0]!.live); return; }
  assert.ok(first!.made.pipelines > 0, "Das erste Mal baut auf, sonst sagt die Zählung nichts");
  // Graukästen bringen eigene Materialien mit. Ihre Shader setzt three jedes Mal neu zusammen, übersetzt werden sie nicht noch einmal.
  assert.deepEqual(later.map(({ made }) => [made.pipelines, made.modules]), [[0, 0], [0, 0]]);
  assert.equal(later[1]!.made.nodes, later[0]!.made.nodes);
  assert.deepEqual(later[1]!.live, later[0]!.live);
  assert.deepEqual(log, { built: 4, gone: 4 });
});
