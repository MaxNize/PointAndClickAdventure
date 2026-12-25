// Die Bühne aus dem Graukasten, ohne Browser: Raumteile sehen während einer Zwischensequenz das Flag `szene.<id>`, wie die Figuren.
import assert from "node:assert/strict";
import test from "node:test";
import { AnimationClip, BoxGeometry, Group, Mesh, MeshBasicMaterial, NumberKeyframeTrack, Object3D, Scene } from "three/webgpu";
import type { GameState } from "@engine/core/runtime/state.ts";
import { liquidState } from "../materials/liquidState.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import { createStage } from "./stage.ts";
import { content, worlds } from "./testWorld.ts";

/** Beschriftungen des Graukastens malen auf ein Canvas, hier auf eins ohne Bild. */
function noCanvas(t: { after(fn: () => void): void }) {
  const context = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 40 }) : () => undefined), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context, width: 0, height: 0 }) } });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
}

test("FA-E-31: Applaus: Die Sitze klatschen nur, solange die Zwischensequenz läuft", (t) => {
  noCanvas(t);
  const root = new Group(), seat = new Object3D();
  seat.name = "sitz_1"; root.add(seat);
  const chairs: LoadedAsset = { root, node: indexNodes(root), clips: [new AnimationClip("klatschen", 2, [new NumberKeyframeTrack("sitz_1.position[x]", [0, 1, 2], [0, 1, 0])])] };
  const stage = createStage({ scene: new Scene(), content, worlds, assets: new Map([["stuhlreihe", chairs]]), onHit: () => undefined });
  stage.setActive("buehne"); stage.show(["buehne"]);
  const built: Object3D[] = [];
  stage.active.group.traverse((o) => { if (o.name === "sitz_1") built.push(o); });
  assert.equal(built.length, 1, "Stuhlreihe steht im Raum");
  const step = (cutscenes: string[], sec: number) => { stage.sync({ flags: new Set<string>(), inventory: new Map(), cutscenes } as unknown as GameState); stage.update(sec, 0); return built[0].position.x; };
  assert.equal(step([], 0.5), 0, "vor dem Stück");
  assert.equal(step(["theaterstueck"], 0.5), 0, "im Stück");
  assert.ok(Math.abs(step(["theaterstueck", "applaus"], 0.5) - 0.5) < 1e-3, "beim Applaus");
  assert.equal(step(["theaterstueck"], 5), 0, "danach kommt die Reihe zur Ruhe");
});

test("FA-E-31: Flüssigkeit im Raum: Material beim Aufstellen, Füllstand und Mischung folgen dem Antrieb", (t) => {
  noCanvas(t);
  const root = new Group(), node = new Object3D(), juice = new Mesh(new BoxGeometry(1, 2, 1), new MeshBasicMaterial({ name: "mat:leuchten-gruen" }));
  node.userData.name = "part:tank"; node.add(juice); root.add(node);
  const tank: LoadedAsset = { root, node: indexNodes(root), clips: [] }, foyer = worlds.get("foyer")!;
  const world = {
    ...foyer, assets: [...foyer.assets, { id: "tank" }],
    liquids: { saft: { node: "part:tank", shape: "schnitt" as const, fill: 0.5, slosh: { hz: 2, damping: 0.2, max: 20 }, second: "leuchten-orange" as const } },
    signals: { ...foyer.signals, giessen: { when: { flag: "an" }, drives: [{ do: "liquid" as const, liquid: "saft", fill: 1, mix: 1, ms: 1000 }] } },
  };
  const stage = createStage({ scene: new Scene(), content, worlds: new Map([...worlds, ["foyer", world]]), assets: new Map([["tank", tank]]), onHit: () => undefined }), state = liquidState(juice);
  stage.setActive("foyer"); stage.show(["foyer"]);
  assert.equal(juice.material as unknown, stage.library("foyer").liquid("leuchten-gruen", "schnitt"));
  const step = (flags: string[], sec: number) => { stage.sync({ flags: new Set(flags), inventory: new Map(), cutscenes: [] } as unknown as GameState); stage.update(sec, 0); return [state.level.w, state.mix].map((v) => Math.round(v * 1e6) / 1e6); };
  assert.deepEqual(step([], 0.1), [0, 0]);
  assert.deepEqual(step(["an"], 0.5), [0.5, 0.5]);
  assert.deepEqual(step(["an"], 1), [1, 1]);
  assert.notEqual(state.second.getHex(), 0xffffff, "zweite Farbe aus den Daten");
});

test("FA-E-33: Die Bühne gibt der Hülle die Politur ihres Raums, auch wenn er erst später kommt", (t) => {
  noCanvas(t);
  const shell = () => { const root = new Group().add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ name: "mat:fliese" }))); return { root, node: indexNodes(root), clips: [] } satisfies LoadedAsset; };
  const stage = createStage({ scene: new Scene(), content, worlds, assets: new Map([["galerie-huelle", shell()]]), rooms: ["galerie"], onHit: () => undefined });
  stage.add("foyer", new Map([["foyer-huelle", shell()]]));
  const polishOf = (room: string) => stage.room(room).asset(`${room}-huelle`)!.root.children[0]!.userData.polish;
  assert.deepEqual([polishOf("foyer"), polishOf("galerie")], [worlds.get("foyer")!.floor!.polish, 0]);
});
