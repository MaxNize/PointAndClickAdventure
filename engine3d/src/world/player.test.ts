// Spielfigur vor dem Start wechseln, ohne Browser und mit den grauen Körpern: Wer `view("player")` hält, merkt nichts davon.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene, Vector3 } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { trackInteractions } from "../app/interactions.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { createActors } from "./actors.ts";
import type { LoadedAsset } from "./assets.ts";
import type { SceneEvents } from "./context.ts";
import { wrapAngle, yawTo } from "./follow.ts";
import type { NightLook } from "./nightLook.ts";
import { createStage } from "./stage.ts";
import { body, spec } from "./testFigure.ts";
import { asVita, content, newRuntime, worlds } from "./testWorld.ts";

const NIGHT = { stages: { fremd: { rim: 1, crease: 1 }, angesprochen: { rim: 1, crease: 1 }, bekannt: { rim: 1, crease: 1 } }, wave: { seconds: 1, edge: 0.1, glow: 1 } } as unknown as NightLook;

/** Beschriftungen des Graukastens malen auf ein Canvas, hier auf eins ohne Bild. */
function game(t: { after(fn: () => void): void }, { assets = new Map<string, LoadedAsset>(), figures = new Map<string, ReturnType<typeof spec>>() } = {}) {
  const context = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 40 }) : () => undefined), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context, width: 0, height: 0 }) } });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
  const scene = new Scene(), host = createRuntimeHost(newRuntime("foyer")), events = createEventBus<SceneEvents>();
  const stage = createStage({ scene, content, worlds, assets: new Map(), onHit: () => undefined });
  stage.setActive("foyer"); stage.show(["foyer"]);
  const actors = createActors({ host, stage, events, assets, players: ["lio", "vita"], figures, nightLook: NIGHT, camera: new PerspectiveCamera() });
  for (const id of stage.rooms.keys()) actors.reset(id, { player: id === "foyer" });
  actors.refresh();
  return { host, stage, events, actors, choose(id: "lio" | "vita") { host.runtime.replaceContent(id === "vita" ? asVita : content); actors.setPlayer(id); actors.refresh(); } };
}

test("FA-E-35: Vita: Der Wechsel vor dem Start tauscht Körper, Tempo und Texte, aber nicht, was andere festhalten", (t) => {
  const { host: { runtime }, actors, choose } = game(t), view = actors.view("player")!, { root } = view, at = root.position.clone();
  const seen = () => root.children.filter((o) => o.visible).length, head = () => actors.headOf("player")!.y - root.position.y;
  assert.equal(root.children.length, 2);
  assert.equal(seen(), 1);
  assert.equal(head(), 1.7);
  const [lio] = root.children.filter((o) => o.visible);
  choose("vita");
  assert.equal(actors.view("player"), view);
  assert.equal(view.root, root);
  assert.equal(seen(), 1);
  assert.ok(!lio!.visible, "Lio ist weg");
  assert.equal(head(), 1.62);
  assert.ok(root.position.equals(at));
  assert.equal(runtime.content.game!.player, "vita");
  assert.equal(runtime.content.characters.get("vita")!.def.speed, 260);
  choose("lio");
  assert.ok(lio!.visible, "und wieder da");
  assert.equal(head(), 1.7);
  actors.keepPlayer();
  assert.deepEqual(root.children, [lio], "Im Spiel steht nur noch der gewählte Körper in der Szene");
  assert.equal(root.children[0]!.visible, true);
  assert.throws(() => actors.setPlayer("vita"), /actors\.player-unknown/);
  assert.throws(() => actors.setPlayer("hubert"), /actors\.player-unknown/);
});

test("FA-E-35: Vita: Wer sie spielt, trifft sie nicht, und ihre Schritte klingen dort, wo sie geht", (t) => {
  const { host: { runtime }, events, actors, choose } = game(t), guest = () => actors.view("figur-vita", "foyer")!.root.visible, steps: number[] = [];
  runtime.setFlag("siegel.werkstatt");
  assert.equal(guest(), true, "mit Lio ist sie nach dem ersten Siegel da");
  choose("vita");
  assert.equal(guest(), false);
  events.on("footstep", ({ actor, world }) => { if (actor === "player") steps.push(world.distanceTo(actors.view("player")!.root.position)); });
  const before = actors.view("player")!.root.position.clone();
  runtime.dispatch({ type: "walkTo", point: [600, 1250] });
  for (let i = 0; i < 120; i++) { runtime.tick(1000 / 60); actors.update(1 / 60); }
  assert.ok(actors.view("player")!.root.position.distanceTo(before) > 0.5);
  assert.ok(steps.length > 1);
  assert.ok(Math.max(...steps) < 0.05);
});

test("FA-E-35: Nach dem Wechsel der Spielfigur spiegelt der Boden den Verzug des neuen Körpers, nicht den des alten", (t) => {
  const asset = () => { const { root, clips } = body(); return { root, clips, node: () => undefined } as unknown as LoadedAsset; };
  const { actors, choose } = game(t, { assets: new Map([["lio", asset()], ["vita", asset()]]), figures: new Map([["lio", spec({ mirrorDelay: 0.1 })], ["vita", spec({ mirrorDelay: 0.2 })]]) });
  const first = actors.lagging();
  choose("vita");
  const second = actors.lagging();
  assert.deepEqual([first.length, second.length], [1, 1]);
  assert.notEqual(second[0], first[0]);
  choose("lio");
  assert.equal(actors.lagging()[0], first[0]);
});

/** Lio in der Rotunde, schaut nach vorn. `facing(point)`: wie weit sein Körper an der Richtung zu diesem Punkt vorbeizeigt (rad) */
function looking(t: Parameters<typeof game>[0]) {
  const g = game(t), root = g.actors.view("player")!.root;
  const turn = (target: string, afar?: boolean) => { g.actors.faceTarget(target, afar); pass(); };
  const pass = () => { for (let i = 0; i < 180; i++) g.actors.update(1 / 60); };
  const away = (yaw: number) => Math.abs(wrapAngle(root.rotation.y - yaw));
  const nodeOf = (target: string) => { const { lookAt, node } = g.stage.active.world.hotspots[target]!; return (lookAt && g.stage.active.node(lookAt)) || g.stage.active.node(node); };
  const names = Object.keys(g.stage.active.world.hotspots).filter(nodeOf);
  const to = (target: string) => { const at = nodeOf(target)!.getWorldPosition(new Vector3()); return yawTo(at.x - root.position.x, at.z - root.position.z); };
  const face = (facing: string) => { g.host.runtime.runEffects([{ type: "face", facing: facing as "back" }]); pass(); };
  pass();
  return { ...g, names, root, turn, face, away, to };
}
const DEGREE = Math.PI / 180;

test("FA-E-89: Aus der Ferne dreht sich der ganze Körper zum Ding, auch in ihrem Rücken, sonst höchstens 50°", (t) => {
  const g = looking(t), { names } = g;
  g.face("front");
  const start = g.root.rotation.y;
  const behind = names.find((name) => g.away(g.to(name)) > 100 * DEGREE)!;
  assert.ok(behind, "ein Ding im Rücken");
  g.turn(behind);
  assert.ok(Math.abs(g.away(start) - 50 * DEGREE) < DEGREE, `${g.away(start) / DEGREE}° statt 50°`);
  g.turn(behind, true);
  assert.ok(g.away(g.to(behind)) < 5 * DEGREE, `${g.away(g.to(behind)) / DEGREE}° daneben`);
});

test("FA-E-89: Nach dem Ansehen aus der Ferne gilt wieder jede Blickrichtung aus dem Inhalt", (t) => {
  const g = looking(t), { names } = g;
  for (const facing of ["back", "left", "right", "front"] as const) {
    g.turn(names[0]!, true);
    g.face(facing);
    assert.ok(g.away(g.stage.plan("foyer").frame.yawOf(facing)) < DEGREE, facing);
  }
});

test("FA-E-89: Wer aus der Ferne angesehen wird, blickt nicht zurück", (t) => {
  const g = looking(t), calls: string[] = [];
  g.host.runtime.setFlag("siegel.werkstatt");
  const vita = g.actors.view("figur-vita", "foyer") as unknown as { lookAt(v: Vector3): void }, before = vita.lookAt;
  vita.lookAt = (v) => { calls.push("blick"); before(v); };
  g.actors.faceTarget("vita", true);
  assert.deepEqual(calls, []);
  g.actors.faceTarget("vita");
  assert.deepEqual(calls, ["blick"]);
});

/** Zwei Sätze an einem Ding der Rotunde, wahlweise aus der Ferne. `gaze()`: wohin Vita sieht, `lio`: wohin die Spielfigur */
function speaking(t: Parameters<typeof game>[0], afar: boolean, look: object[] = [{ type: "say", text: "Eins." }, { type: "say", text: "Zwei." }]) {
  const g = looking(t), { runtime } = g.host, interactions = trackInteractions(g.host, g.events, g.actors.faceTarget);
  t.after(() => interactions.dispose());
  runtime.setFlag("siegel.werkstatt");
  const target = g.names[0]!, changed = structuredClone(content.rooms.get("foyer")!), hotspot = changed.def.hotspots![target]!;
  Object.assign(hotspot, { lookFromAfar: afar }); Object.assign(hotspot.verbs, { look });
  runtime.replaceContent({ ...content, rooms: new Map(content.rooms).set("foyer", changed) });
  const vita = g.actors.view("figur-vita", "foyer") as unknown as { look?: Vector3 }, eyes = g.actors.view("player") as unknown as { eyes: number };
  const frame = () => { runtime.tick(1000 / 60); interactions.check(); g.actors.update(1 / 60); };
  // Der Körper läuft nach dem Kern noch aus, der Blick gilt der Stelle beim Satz.
  const atPlayer = () => vita.look !== undefined && vita.look.distanceTo(g.root.position.clone().setY(g.root.position.y + eyes.eyes)) < 0.5;
  /** Bis dieser Satz dasteht */
  const until = (text: string) => { for (let i = 0; i < 6000 && runtime.state.speech?.text !== text; i++) frame(); assert.equal(runtime.state.speech?.text, text); };
  return { ...g, runtime, target, frame, atPlayer, until, look: () => assert.deepEqual(runtime.dispatch({ type: "interact", target, verb: "look" }), { ok: true }) };
}

test("FA-E-89: Bei keinem Satz aus dem Ansehen aus der Ferne blickt jemand zur Spielfigur, danach wieder bei jedem", (t) => {
  const g = speaking(t, true);
  g.look();
  assert.equal(g.runtime.state.speech?.text, "Eins.", "der Satz beginnt sofort, vor `faceTarget`");
  assert.equal(g.atPlayer(), false, "erster Satz");
  g.until("Zwei.");
  assert.equal(g.atPlayer(), false, "zweiter Satz");
  while (g.runtime.busy) g.frame();
  g.runtime.runEffects([{ type: "say", text: "Drei." }]);
  assert.equal(g.atPlayer(), true, "ein Satz danach");
});

test("FA-E-89: Wer vorher schon hinsah, behält seinen Blick. Nach dem Hinlaufen sehen bei jedem Satz alle hin", (t) => {
  const afar = speaking(t, true);
  afar.runtime.runEffects([{ type: "say", text: "Null." }]);
  while (afar.runtime.busy) afar.frame();
  assert.equal(afar.atPlayer(), true);
  afar.look();
  assert.equal(afar.atPlayer(), true, "der alte Blick kommt zurück");
  const near = speaking(t, false);
  near.look();
  for (const text of ["Eins.", "Zwei."]) { near.until(text); assert.equal(near.atPlayer(), true, text); }
});

test("FA-E-89: Folgt auf das Ansehen aus der Ferne eine Szene, sehen in ihr wieder alle den Sprecher an", (t) => {
  const scene = [...content.cutscenes.keys()][0]!, g = speaking(t, true);
  g.look();
  g.frame();
  g.runtime.events.emit("cutsceneStarted", { cutscene: scene });
  g.runtime.events.emit("say", { ...g.runtime.state.speech!, actor: "player" });
  assert.equal(g.atPlayer(), true);
});
