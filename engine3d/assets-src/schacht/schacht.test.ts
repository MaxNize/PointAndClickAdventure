// Schacht: Bewegungen aus world3d gegen die Maße der Assets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createSpring } from "../../src/world/flywheel.ts";
import { SEAL } from "../siegel/seal.ts";
import { BOLT, FLAP, HOLE, SEAL_AT } from "./layout.ts";

type Pose = { a: { rx?: number; y?: number }; b: { rx?: number; y?: number }; hz: number; damping: number; delayMs?: number; keys: [number, number][] };
const { motions } = JSON.parse(readFileSync(new URL("../../world3d/maschinenraum/pult.json", import.meta.url), "utf8")) as { motions: Record<string, Pose> };
const RAD = Math.PI / 180;
/** Weg einer Pose als Anteil 0 bis 1 (und darüber), ab dem Umlegen in Schritten von 10 ms. */
function travel(m: Pose, seconds: number): number[] {
  const spring = createSpring(m.hz, m.damping, (m.delayMs ?? 0) / 1000), out: number[] = [];
  spring.set(1, 0);
  for (let i = 1; i <= seconds * 100; i++) out.push(spring.value(i / 100));
  return out;
}

test("FA-E-32: Schacht: Der Riegel ist oben, bevor die Klappe ihn erreicht, und die offene Klappe bleibt vor der Lauffläche", () => {
  const flap = motions["schacht-klappe"], bolt = travel(motions["schacht-riegel"], 0.6), open = travel(flap, 3);
  assert.equal(flap.b.rx, FLAP.open);
  assert.equal(motions["schacht-riegel"].b.y, BOLT.lift);
  // Der Riegel greift 12 mm über die Oberkante der Klappe
  const overlap = FLAP.y + FLAP.h - BOLT.y, started = open.findIndex((v) => v * FLAP.open > 1);
  assert.ok(bolt[started] * BOLT.lift > overlap, `Riegel erst ${(bolt[started] * 1000 * BOLT.lift).toFixed(0)} mm hoch`);
  const reach = FLAP.z + FLAP.h * Math.sin(FLAP.open * RAD);
  assert.ok(reach / 0.005 < 135, `reicht bis y ${(reach / 0.005).toFixed(0)}`);
  const lowest = Math.min(...open.map((v) => FLAP.y + FLAP.h * Math.cos(v * FLAP.open * RAD)));
  assert.ok(lowest > 0.05, `schwingt bis ${lowest.toFixed(2)} m über den Boden`);
});

test("FA-E-32: Schacht: Das Siegel schwebt frei über dem Dorn und passt durch die Öffnung", () => {
  const { y, radius, float, tip } = SEAL_AT, keys = motions["siegel-schwebt"].keys.map((k) => k[1]);
  assert.equal(Math.max(...keys), float);
  assert.equal(Math.min(...keys), -float);
  assert.ok(y - radius - float > tip, "berührt den Dorn");
  assert.ok(y + radius + float < HOLE.y1 && 2 * radius < HOLE.w, "stößt an den Rahmen");
  // Ganz gependelt bleibt es hinter der geschlossenen Klappe
  const front = SEAL_AT.z + radius * (Math.sin(15 * RAD) * 0.7 + SEAL.front * Math.cos(15 * RAD));
  assert.ok(front < FLAP.z - FLAP.thick / 2, `ragt bis z ${front.toFixed(3)}`);
});
