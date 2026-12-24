import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Euler, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { turnOf } from "./bolts.ts";
import tor from "./index.ts";
import { type Arch, archTop, BOLTS, HOLE, LEAF, OPEN_DEG, OPENING, REBATE, SILL } from "./plan.ts";

const { kit } = createKit("tor");
type Pose = { x?: number; rx?: number; ry?: number; rz?: number };
type Motion = { type: string; node: string; b: Pose; hz: number; damping: number; delayMs: number };
const world = JSON.parse(fs.readFileSync(new URL("../../world3d/foyer/tor.json", import.meta.url), "utf8")) as { motions: Record<string, Motion>; parts: Record<string, { drives: { do: string; motion?: string }[] }> };
const root = (await tor.build(kit)) as Object3D;
const node = (name: string): Object3D => { let hit: Object3D | undefined; root.traverse((o) => { if ([o.name, o.userData.name].includes(name)) hit = o; }); assert.ok(hit, name); return hit; };

/** Alle Punkte unter `top` in Torkoordinaten. Der Lichtstreifen zählt nicht, er ist Licht und kein Körper: Die Hälften dürfen sich 5 mm überlappen. */
function points(top: Object3D): Vector3[] {
  root.updateMatrixWorld(true);
  const out: Vector3[] = [];
  top.traverse((o) => { if ([o, o.parent].some((k) => `${k?.name}${k?.userData.name}`.includes("torlicht"))) return; const p = (o as Mesh).geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
  return out;
}
const inside = (a: Arch, p: Vector3) => Math.abs(p.x) <= a.half && p.y <= archTop(a, p.x);

test("FA-E-32: Tor: Flügel schwingen frei an Rahmen, Wand und Schwelle vorbei, Riegel gezogen", () => {
  for (let i = 1; i <= 4; i++) node(`pivot:riegel-${i}`).position.x += world.motions[`riegel-${i}`].b.x!;
  for (const [side, sign] of [["links", 1], ["rechts", -1]] as const) {
    const wing = node(`pivot:torfluegel-${side}`), b = world.motions[`torfluegel-${side}`].b;
    assert.equal(b.ry, sign * OPEN_DEG);
    for (let deg = 0; deg <= OPEN_DEG; deg += 3) {
      wing.rotation.copy(new Euler(0, (sign * deg * Math.PI) / 180, 0));
      for (const p of points(wing)) {
        const where = `${side} ${deg} Grad bei ${p.toArray().map((v) => v.toFixed(3)).join("/")}`;
        assert.ok(p.y > SILL, `Schwelle, ${where}`);
        assert.ok(p.x * sign < 0.0005, `Mitte, ${where}`);
        if (p.z > REBATE) assert.ok(inside(OPENING, p), `Rahmen, ${where}`);
        else if (p.z > HOLE.back) assert.ok(inside(HOLE, p), `Wand, ${where}`);
      }
    }
    wing.rotation.set(0, 0, 0);
  }
});

test("FA-E-32: Tor: Flügel überdecken den Rahmen, kein Licht am Rand", () => {
  assert.ok(LEAF.half - OPENING.half >= 0.03 && LEAF.crown - OPENING.crown >= 0.03 && LEAF.front < REBATE);
});

test("FA-E-32: Tor: Jeder Riegel sperrt in Ruhe und gibt den Spalt frei, sein Ritzel rollt ohne Schlupf", () => {
  for (const i of [1, 2, 3, 4]) {
    const [bar, wheel] = [world.motions[`riegel-${i}`], world.motions[`ritzel-${i}`]];
    assert.equal(bar.b.x, BOLTS.travel);
    assert.ok(Math.abs(wheel.b.rz! - turnOf(bar.b.x!)) < 0.01);
    assert.deepEqual([wheel.hz, wheel.damping, wheel.delayMs], [bar.hz, bar.damping, bar.delayMs]);
  }
  const { kit: fresh } = createKit("tor"), closed = tor.build(fresh) as Object3D;
  let tip = 0;
  closed.traverse((o) => { if ([o.name, o.userData.name].includes("pivot:riegel-1")) { closed.updateMatrixWorld(true); const p = (o.children[0] as Mesh).geometry.attributes.position; for (let k = 0; k < p.count; k++) tip = Math.min(tip, new Vector3().fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).x); } });
  assert.ok(tip < -0.08 && tip + BOLTS.travel > LEAF.gap, `Spitze bei ${tip}`);
});

test("FA-E-32: Tor: Jedes der vier Siegel zieht genau seinen Riegel", () => {
  ["galerie", "werkstatt", "buehne", "maschinenraum"].forEach((saal, i) => assert.deepEqual(world.parts[`siegel-${saal}`].drives.filter((d) => d.do === "pose").map((d) => d.motion), [`riegel-${i + 1}`, `ritzel-${i + 1}`]));
});
