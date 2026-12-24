// Reparatur: Die Kamera zeigt der Reihe nach, was gerade geschieht, und kommt dabei durch nichts hindurch.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { createFlywheel, createSpring } from "../../world/flywheel.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { inWall } from "./follow.ts";
import { CALM, PRESS, PRINT_SEC, ROOM, TAKES } from "./repair.ts";
import { lookOf, type V3 } from "./track.ts";

const world = worlds.get(ROOM)!, frame = createRoomFrame(world.frame), view = standardView(world), { def } = content.rooms.get(ROOM)!;
const at = ([x, y, z]: V3) => frame.toWorld([x * 200, z * 200], y);
const STEP = 1 / 30, times = Array.from({ length: 12 / STEP }, (_, i) => i * STEP);
/** Lage im Bild, −1 bis 1 */
function seen(p: V3, t: number, takes = TAKES) {
  const look = lookOf(takes, t), camera = new PerspectiveCamera(look.fov, 16 / 9, 0.1, 90);
  camera.position.set(...look.position);
  camera.lookAt(...look.target);
  camera.updateMatrixWorld();
  return new Vector3(...p).project(camera);
}
const inFrame = (p: V3, t: number, edge = 0.6, takes = TAKES) => { const s = seen(p, t, takes); return Math.abs(s.x) < edge && Math.abs(s.y) < edge; };

test("FA-E-37: Presse: Zahnrad, Abtrieb, Kegelräder und Stempel kommen in der Reihenfolge der Kraft ins Bild", () => {
  for (const [name, t] of [["gear", 0.1], ["gear", 1.2], ["output", 2.1], ["bevel", 3], ["die", 4.5]] as const) assert.ok(inFrame(PRESS[name], t), `${name} fehlt bei ${t} s`);
  assert.ok(!inFrame(PRESS.die, 2.1, 1), "der Stempel ist zu früh im Bild");
});

test("FA-E-37: Presse: Der Stempel schlägt zu, während die Kamera ihn zeigt", () => {
  const { rpm, upSec, downSec } = world.phases.presse!, wheel = createFlywheel(rpm, upSec, downSec), { at: hit } = world.emitters.funken!.burst!;
  wheel.set(true, 0);
  const hits = times.filter((t) => Math.floor(wheel.turns(t + STEP) - hit) > Math.floor(wheel.turns(t) - hit));
  assert.ok(hits.some((t) => Math.abs(t - PRINT_SEC) < 0.1), `Schläge bei ${hits.map((t) => t.toFixed(2))}`);
  for (const t of [PRINT_SEC, PRINT_SEC + 0.35]) assert.ok(inFrame(PRESS.die, t), `Stempel nicht im Bild bei ${t} s`);
  assert.ok(hits.some((t) => t > 6 && inFrame(PRESS.die, t) && inFrame(PRESS.gear, t, 0.9)), "kein Schlag im weiten Bild");
});

test("FA-E-37: Presse: Kamera nie in Wand, Möbel oder Figur und nie schneller als 3 m/s", () => {
  const people = [def.hotspots!["hotspot-siegelpresse"]!.walkTo, ...def.characters!].map((c) => frame.toWorld([c.x, c.y]));
  for (const takes of [TAKES, CALM]) for (const t of times) {
    const p = at(lookOf(takes, t).position), [x, y] = frame.toPlan(p), where = `bei ${t.toFixed(2)} s`;
    assert.ok(!inWall(frame, view, p), `in der Wand ${where}`);
    for (const [what, box] of Object.entries(PLAN[ROOM]!.objekte)) assert.ok(!insideBox(planBox(box), [x, y, p.y * 100], 8), `in „${what}“ ${where}`);
    for (const f of people) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > 0.6, `an einer Figur ${where}`);
    assert.ok(p.distanceTo(at(lookOf(takes, t + STEP).position)) / STEP < 3, `zu schnell ${where}`);
  }
  for (const p of [PRESS.gear, PRESS.die]) assert.ok(inFrame(p, 0, 0.9, CALM), "ruhiges Bild zeigt nicht alles");
});

test("FA-E-37: Presse: Das Zahnrad rastet unter Lios Hand ein, bevor das Getriebe zieht", () => {
  const def = world.motions["presse-einrasten"]!, { rpm, upSec, downSec } = world.phases.presse!;
  assert.ok(def.type === "pose" && def.damping === 1, "federt das Rad nach, stößt es durch das Lager");
  const slide = createSpring(def.hz, def.damping, (def.delayMs ?? 0) / 1000, def.a.z), wheel = createFlywheel(rpm, upSec, downSec);
  slide.set(def.b.z!, 0);
  wheel.set(true, 0);
  // Die Hand ist 0,4 bis 0,5 s nach dem Zugreifen am Ziel (grab.ts).
  assert.ok(slide.value(0.15) > 0.09 && slide.value(0.55) < 0.002, `${slide.value(0.15)} und ${slide.value(0.55)} m vor dem Sitz`);
  assert.ok(wheel.turns(0.55) < 0.05, "die Presse dreht schon, bevor das Rad sitzt");
  const lio = content.rooms.get(ROOM)!.def.hotspots!["hotspot-siegelpresse"]!.walkTo;
  assert.ok(Math.hypot(lio.x / 200 - PRESS.gear[0], lio.y / 200 - PRESS.gear[2]) < 0.65, "Lios Arm reicht nicht bis zum Lager");
});
