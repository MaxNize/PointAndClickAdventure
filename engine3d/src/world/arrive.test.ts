// Nach einer übersprungenen Sequenz steht alles am Ziel, was unterwegs war (`arrive`), nur Schleifen laufen weiter, wo sie sind.
import assert from "node:assert/strict";
import test from "node:test";
import { AnimationClip, Group, NumberKeyframeTrack, Object3D, Scene } from "three/webgpu";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { Room } from "@engine/core/schema/index.ts";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import { createRoomDrives, type PhaseHit } from "./drives.ts";
import { noCanvas } from "./noCanvas.ts";
import { composeRooms } from "./room3d.ts";
import type { Room3D } from "./schema.ts";
import { createStage } from "./stage.ts";
import { content, worlds } from "./testWorld.ts";

const BASE = { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "kiste" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } };
const DEF = { hotspots: {}, parts: {} } as unknown as Room;
const flags = (...names: string[]) => ({ flags: new Set(names), inventory: new Map<string, number>() });
const clip = (name: string, mode: string) => ({ do: "clip", asset: "kiste", clip: name, mode });
const PARTS = {
  phases: { werk: { rpm: 60, upSec: 4, downSec: 4 } },
  motions: {
    rad: { type: "spin", node: "pivot:rad", rpm: 60, phase: "werk" },
    klappe: { type: "pose", node: "pivot:klappe", a: { x: 0 }, b: { x: 1 }, hz: 0.2, damping: 0.4, delayMs: 3000 },
    zeiger: { type: "gauge", node: "pivot:zeiger", read: "probe.wert", stops: [[0, { rz: 0 }], [10, { rz: 90 }]], hz: 0.5, damping: 0.2 },
  },
  sounds: { schlag: { sound: "tick", gain: 1, phase: "werk", at: [0.5] } },
  signals: {
    los: { when: { flag: "los" }, drives: [
      { do: "glow", node: "glut", ms: 7500, on: 2, off: 0 }, { do: "motion", motion: "rad" }, { do: "pose", motion: "klappe" },
      { do: "mood", mood: "abend", ms: 1000 }, clip("auf", "hold"), clip("fall", "once"), clip("regen", "loop"),
    ] },
    kurz: { when: { flag: "kurz" }, drives: [{ do: "mood", mood: "blitz", ms: 1000, forMs: 5000 }] },
  },
};

function drives(onHit?: (hit: PhaseHit) => void) {
  const { rooms } = composeRooms({ "world3d/stube/base.json": BASE, "world3d/stube/probe.json": { schemaVersion: 1, motions: PARTS.motions, phases: PARTS.phases } }), { room } = rooms.get("stube")!;
  const whole = { ...room, sounds: PARTS.sounds, signals: PARTS.signals } as unknown as Room3D;
  return createRoomDrives(whole, DEF, onHit, () => 6, undefined, (_, state) => (state.flags.has("los") ? 10 : 0));
}
const clipsOf = (d: ReturnType<typeof drives>) => Object.fromEntries(d.clips.map((c) => [c.clip, +c.time.toFixed(6)]));

test("FA-E-31: `arrive` stellt Rampen, Federn, Messwerte, Abläufe und Clips ans Ziel, Schleifen laufen von ihrer Stelle weiter", () => {
  const d = drives();
  d.sync(flags(), { snap: true });
  d.sync(flags("los", "kurz"));
  d.update(1);
  assert.ok(d.glow.get("glut")! < 1 && d.offsets.get("pivot:klappe")!.x === 0 && d.moods.get("blitz") === 1, "alles ist unterwegs");
  d.sync(flags("los", "kurz"), { arrive: true });
  const seen = () => ({ glut: d.glow.get("glut"), klappe: d.offsets.get("pivot:klappe")!.x, zeiger: +d.offsets.get("pivot:zeiger")!.rz.toFixed(9), abend: d.moods.get("abend"), blitz: d.moods.get("blitz") });
  const there = { glut: 2, klappe: 1, zeiger: +(Math.PI / 2).toFixed(9), abend: 1, blitz: 0 };
  assert.deepEqual([seen(), clipsOf(d)], [there, { auf: 6, fall: 6, regen: 1 }]);
  d.update(2);
  assert.deepEqual([seen(), clipsOf(d)], [there, { auf: 6, fall: 6, regen: 3 }], "danach kommt nichts mehr nach");
});

test("FA-E-31: Eine Schleife, die endet, bringt ihre Runde auch nach dem Überspringen zu Ende", () => {
  const d = drives();
  d.sync(flags("los"), { snap: true });
  d.update(2);
  d.sync(flags(), { arrive: true });
  assert.deepEqual(clipsOf(d), { auf: 0, fall: 0, regen: 2 });
  d.update(3);
  assert.equal(clipsOf(d).regen, 5);
});

test("FA-E-31: `arrive` behält die Umdrehungen und lässt nichts schlagen", () => {
  const hits: PhaseHit[] = [], d = drives((hit) => hits.push(hit));
  d.sync(flags(), { snap: true });
  d.sync(flags("los"));
  d.update(1.9);
  const { turns } = d.phase("werk");
  assert.ok(turns > 0.4 && turns < 0.5);
  d.sync(flags("los"), { arrive: true });
  d.update(0);
  assert.deepEqual([d.phase("werk"), hits], [{ turns, level: 1, epoch: 0 }, []]);
  d.update(0.1);
  assert.equal(hits.length, 1, "der nächste Schlag kommt zu seiner Zeit");
});

test("FA-E-31: `catchUp` stellt Knoten und Graukästen noch im selben Aufruf hin", (t) => {
  noCanvas(t);
  const root = new Group(), lid = new Object3D(), foyer = worlds.get("foyer")!;
  lid.name = "deckel"; root.add(lid);
  const chest: LoadedAsset = { root, node: indexNodes(root), clips: [new AnimationClip("auf", 4, [new NumberKeyframeTrack("deckel.position[x]", [0, 4], [0, 1])])] };
  const world = { ...foyer, assets: [...foyer.assets, { id: "kiste" }], signals: { ...foyer.signals, auf: { when: { flag: "auf" }, drives: [{ do: "clip" as const, asset: "kiste", clip: "auf", mode: "hold" as const }] } } };
  const stage = createStage({ scene: new Scene(), content, worlds: new Map([...worlds, ["foyer", world]]), assets: new Map([["kiste", chest]]), onHit: () => undefined });
  const state = { flags: new Set(["auf", "foyer.tor-offen"]), inventory: new Map(), cutscenes: [] } as unknown as GameState;
  stage.setActive("foyer"); stage.show(["foyer"]);
  stage.sync(state);
  stage.update(1, 1);
  assert.ok(Math.abs(lid.position.x - 0.25) < 1e-3, "unterwegs");
  const gate = () => { const all: number[] = []; stage.active.asset("tor")!.root.traverse((o) => all.push(...o.position.toArray(), ...o.quaternion.toArray())); return all.map((v) => +v.toFixed(6)); }, before = gate();
  stage.catchUp(state);
  const after = gate();
  assert.ok(Math.abs(lid.position.x - 1) < 1e-3, `${lid.position.x} statt 1`);
  assert.notDeepEqual(after, before, "auch der Graukasten springt");
  for (let i = 0; i < 40; i++) stage.update(0.1, 1 + i / 10);
  assert.deepEqual(gate(), after, "danach steht er");
});
