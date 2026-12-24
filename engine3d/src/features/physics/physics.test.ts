import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationClip, Group, QuaternionKeyframeTrack } from "three/webgpu";
import pile from "../../../assets-src/spender/pile.json" with { type: "json" };
import { BOWL, GLOBE, LOOSE } from "../../../assets-src/spender/layout.ts";
import { CHAIN, EYE_Y, HOOK_Y } from "../../../assets-src/kette/layout.ts";
import type { LoadedAsset } from "../../world/assets.ts";
import { createCrank } from "./crank.ts";
import { pack, unpack, type Pose, type ToWorker } from "./messages.ts";
import { loadRapier } from "./rapier.ts";
import { createSimulation } from "./simulate.ts";

const R = await loadRapier(), [cx, cy, cz] = GLOBE.center;
const heap: Pose[] = pile.map(([x, y, z, a, b, c, d, scale]) => ({ p: [x! + cx, y! + cy, z! + cz], q: [a!, b!, c!, d!], scale: scale! }));
const tray: Pose = { p: [0.022, BOWL.y + LOOSE.outer * 0.9, 0.5], q: [-0.21, 0.06, 0.12, 0.97], scale: 1 };
const links: Pose[] = Array.from({ length: CHAIN.links }, (_, i) => ({ p: [0, EYE_Y - CHAIN.pitch * (i + 0.5), 0], q: i % 2 ? [0, 0, 0, 1] : [0, Math.SQRT1_2, 0, Math.SQRT1_2], scale: 1 }));
const far = (a: Pose, b: Pose) => Math.hypot(...a.p.map((v, k) => v - b.p[k]!));

/** Spielt Nachrichten zu ihren Zeiten ab, danach bis zur Ruhe. */
function run(setup: ToWorker[], script: [number, ToWorker][], seconds: number, look: (poses: Pose[], t: number) => void) {
  const simulate = createSimulation(R);
  for (const m of setup) simulate(m);
  let last = 0;
  for (let i = 0, t = 0; t < seconds; i++, t = i / 60) {
    for (const [at, m] of script) if (at >= t && at < t + 1 / 60 - 1e-9) simulate(m);
    const out = simulate({ do: "step", dt: 1 / 60 })!, data = out.dispenser ?? out.chain;
    if (data) { last = t; look(unpack(data), t); }
  }
  return last;
}
const DISPENSER: ToWorker[] = [{ do: "dispenser", gears: pack(heap), tray: pack([tray]) }];

test("FA-E-36: Kurbeln rührt die Kugel, eins fällt durch, keins verlässt das Glas, danach ist Ruhe", () => {
  const turns = Array.from({ length: 34 }, (_, i): [number, ToWorker] => [i / 60, { do: "turn", angle: -0.037 }]);
  let end: Pose[] = [];
  const last = run(DISPENSER, [...turns, [0.56, { do: "release" }], [0.8, { do: "deliver" }]], 9, (poses) => {
    end = poses;
    for (const g of poses.slice(0, -1)) if (g.scale && g.p[1] > cy + GLOBE.floor) assert.ok(Math.hypot(g.p[0] - cx, g.p[1] - cy, g.p[2] - cz) < GLOBE.inner, "Rad im Glas");
  });
  const gears = end.slice(0, -1), moved = gears.filter((g, i) => g.scale && far(g, heap[i]!) > 0.01).length;
  assert.equal(gears.filter((g) => g.scale === 0).length, 1);
  assert.ok(moved > 12, `nur ${moved} Räder haben sich bewegt`);
  assert.ok(last < 7.5, `erst nach ${last.toFixed(1)} s ruhig`);
  // Das neue Rad liegt in der Schale.
  const [x, y, z] = end.at(-1)!.p;
  assert.ok(Math.abs(x) < BOWL.half && y > BOWL.y && y < BOWL.y + 0.09 && z > BOWL.z[0] && z < BOWL.z[1], `Rad liegt bei ${[x, y, z].map((v) => v.toFixed(3)).join(" ")}`);
});

test("FA-E-36: ohne Anstoß rechnet nichts, „Klonk“ lässt die Räder nur hüpfen", () => {
  assert.equal(run(DISPENSER, [], 1, () => {}), 0);
  let high = 0, end: Pose[] = [];
  run(DISPENSER, [[0.1, { do: "jolt", speed: 0.55 }]], 6, (poses) => { end = poses; high = Math.max(high, ...poses.slice(0, -1).map((g, i) => g.p[1] - heap[i]!.p[1])); });
  assert.ok(high > 0.004 && high < 0.06, `${(high * 1000).toFixed(0)} mm hoch`);
  assert.ok(end.every((g) => g.scale > 0));
});

test("FA-E-36: Kette schwingt nach dem Stoß, dehnt sich nicht und kommt zur Ruhe", () => {
  let wide = 0, stretch = 0;
  const last = run([{ do: "chain", links: pack(links), hook: pack([{ p: [0, HOOK_Y, 0], q: [0, 0, 0, 1], scale: 1 }]) }], [[0, { do: "push", v: [0.16, 0, 0.05], rattle: 0.1 }]], 90, (poses) => {
    wide = Math.max(wide, Math.abs(poses.at(-1)!.p[0]));
    for (let i = 1; i < CHAIN.links; i++) stretch = Math.max(stretch, far(poses[i]!, poses[i - 1]!) - CHAIN.pitch);
  });
  assert.ok(wide > 0.02 && wide < 0.12, `Ausschlag ${wide.toFixed(3)} m`);
  assert.ok(stretch < 0.002, `gedehnt um ${(stretch * 1000).toFixed(1)} mm`);
  assert.ok(last > 5 && last < 60, `ruhig nach ${last.toFixed(0)} s`);
});

test("FA-E-36: Ablauf am Spender: Rad fällt, neues kommt, bei „klonk“ nur der Schlag", () => {
  const plate = new Group(), root = new Group(), sent: ToWorker[] = [];
  plate.name = "teller-dreh";
  root.add(plate);
  const clip = (name: string, seconds: number, z: number) => new AnimationClip(name, seconds, [new QuaternionKeyframeTrack("teller-dreh.quaternion", [0, 0.56, seconds], [0, 0, 0, 1, 0, 0, Math.sin(z / 2), Math.cos(z / 2), 0, 0, Math.sin(z / 2), Math.cos(z / 2)])]);
  const crank = createCrank({ root, node: (n) => (n === plate.name ? plate : undefined), clips: [clip("kurbeln", 1.7, 1.2566), clip("klonk", 1.1, 0.1)] } as LoadedAsset, (m) => sent.push(m))!;
  const play = (name: "kurbeln" | "klonk") => { sent.length = 0; crank.start(name); let least = 1; for (let i = 0; i < 120; i++) { crank.update(1 / 60); least = Math.min(least, crank.tray); } return least; };
  for (let k = 0; k < 2; k++) {
    assert.equal(play("kurbeln"), 0);
    assert.deepEqual(sent.filter((m) => m.do !== "turn").map((m) => m.do), ["jolt", "jolt", "jolt", "release", "jolt", "deliver"]);
    const turned = sent.reduce((sum, m) => sum + (m.do === "turn" ? m.angle : 0), 0);
    assert.ok(Math.abs(turned + 1.2566) < 1e-3, `Teller dreht ${turned}`);
  }
  assert.equal(play("klonk"), 1);
  assert.deepEqual(sent.filter((m) => m.do !== "turn").map((m) => m.do), ["jolt"]);
  assert.equal(crank.tray, 1);
});
