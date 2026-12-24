// Mechanik der Presse: world3d/werkstatt/presse.json gegen die Maße aus layout.ts, gerechnet mit createRoomDrives wie im Spiel.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Vector3, type Mesh, type Object3D } from "three";
import type { Room } from "@engine/core/schema/index.ts";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createRoomDrives, type PhaseHit } from "../../src/world/drives.ts";
import { composeRooms } from "../../src/world/room3d.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { bevelPair, gearOutline, type ToothSpec } from "../kit/gears.ts";
import { createKit, type V2 } from "../kit/index.ts";
import asset from "./index.ts";
import { BEARING, BEAT, BEVEL, COLUMN, DIE, DRIVE, LOOSE, OUTPUT, PINION, RAM, STRIKE, STROKE, THREAD, TURNS, WAX } from "./layout.ts";

const RAD = Math.PI / 180, room = composeRooms(readWorld(ROOT).files).rooms.get("werkstatt")!.room, def = JSON.parse(fs.readFileSync(`${ROOT}content3d/rooms/werkstatt/room.json`, "utf8")) as Room;
const FIXED = { flags: new Set(["werkstatt.presse-repariert"]), inventory: new Map<string, number>() }, BROKEN = { flags: new Set<string>(), inventory: new Map<string, number>() };
const start = (r: Room3D = room, onHit?: (h: PhaseHit) => void) => createRoomDrives(r, def, onHit), beat = 60 / BEAT.rpm;
type Drives = ReturnType<typeof start>;
const rz = (d: Drives, name: string) => d.offsets.get(`pivot:${name}`)!.rz / RAD, hub = (d: Drives) => d.offsets.get("pivot:stempel")!.y;

test("FA-E-32: genau ein Hub je 1,6 s, Aufschlag bei 0,28, 36 cm tief und nie tiefer", () => {
  const hits: number[] = [], withSparks: Room3D = { ...room, sounds: {}, emitters: { funken: { effect: "sparks", node: "emit:funken", rate: 0, phase: "presse", burst: { at: 0.28, count: 1 } } } };
  let time = 0;
  const d = start(withSparks, () => hits.push(time));
  assert.ok(Math.abs(beat - 1.6) < 1e-9);
  d.sync(FIXED, { snap: true });
  const dt = 0.002;
  let strikes = 0, down = false;
  for (let i = 1; i <= 16 / dt; i++) {
    time = i * dt;
    d.update(dt);
    const y = hub(d);
    assert.ok(y >= -STROKE - 1e-9 && y <= 1e-9);
    if (y < -STROKE + 1e-6) { if (!down) strikes++; down = true; } else down = false;
  }
  assert.equal(strikes, 10);
  assert.equal(hits.length, 10);
  // Der Funkenstoß kommt genau, wenn der Stempel unten ankommt
  for (const [i, t] of hits.entries()) assert.ok(Math.abs(t - (i + BEAT.strike) * beat) <= dt, `Funken bei ${t}`);
  const at = (share: number) => { const x = start(); x.sync(FIXED, { snap: true }); x.update(share * beat); return hub(x); };
  assert.ok(Math.abs(at(0.28) + STROKE) < 1e-9 && at(0.27) > -STROKE + 0.02 && at(0.9) === 0);
});

/** Verdrehung der Teile aus ihren Werten in world3d, auch zwischen den Punkten und im Anlauf. */
function eachMoment(check: (d: Drives, label: string) => void) {
  const run = start();
  run.sync(BROKEN, { snap: true });
  run.sync(FIXED);
  for (let i = 0; i < 160; i++) { run.update(0.0371); check(run, `Anlauf ${(i * 0.0371).toFixed(2)} s`); }
}
const turnOf = (motion: string) => { const m = room.motions[motion]!; assert.ok(m.type === "cycle"); return m.keys[1]![1]; };

test("FA-E-32: Kraftfluss: jede Drehung folgt aus Zähnezahlen, die Spindel aus ihrer Steigung", () => {
  for (const [name, turns] of Object.entries(TURNS)) assert.ok(Math.abs(turnOf(`presse-${name}`) - turns) < 1e-9, `${name}: ${turnOf(`presse-${name}`)} statt ${turns}`);
  assert.equal(TURNS.lagerrad / TURNS.antrieb, -PINION.teeth / LOOSE.teeth);
  assert.equal(TURNS.welle / TURNS.kegelrad, bevelPair(BEVEL, { axisA: [0, 1, 0], axisB: [1, 0, 0] }).ratio);
  const wrapped = (deg: number) => Math.abs(deg - 360 * Math.round(deg / 360));
  eachMoment((d, label) => {
    const y = d.offsets.get("pivot:spindel")!.y;
    assert.ok(wrapped(rz(d, "spindel") - (y / THREAD.lead) * 360) < 1e-6, `Spindel verlässt ihr Gewinde, ${label}`);
    assert.ok(Math.abs(y - hub(d)) < 1e-9, `Stempel und Spindel trennen sich, ${label}`);
    assert.ok(wrapped(rz(d, "kegelrad") - rz(d, "spindel")) < 1e-6);
  });
  // Oben schleift das Gewinde nie durch: Eine Umdrehung hebt um lead, der Hub sind anderthalb
  assert.ok(Math.abs(TURNS.spindel / 360) === STROKE / THREAD.lead);
});

/** Tiefste Ecke von a in b. Beide Umrisse in Weltlage. */
function depth(a: readonly V2[], b: readonly V2[]): number {
  let worst = 0;
  const box = [0, 1].map((k) => [Math.min(...b.map((p) => p[k])), Math.max(...b.map((p) => p[k]))]);
  for (const [x, y] of a) {
    if (x < box[0][0] || x > box[0][1] || y < box[1][0] || y > box[1][1]) continue;
    let inside = false, near = Infinity;
    b.forEach(([ax, ay], i) => {
      const [bx, by] = b[(i + 1) % b.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) inside = !inside;
      near = Math.min(near, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    });
    if (inside) worst = Math.max(worst, near);
  }
  return worst;
}
const world = (spec: ToothSpec, [x, y]: V2, deg: number): V2[] => gearOutline({ ...spec, flank: 6 }).map(([u, v]) => [x + u * Math.cos(deg * RAD) - v * Math.sin(deg * RAD), y + u * Math.sin(deg * RAD) + v * Math.cos(deg * RAD)]);

test("FA-E-32: Lagerrad greift in beide Ritzel, im Anlauf und in jeder Phase, ohne Überschneidung", () => {
  eachMoment((d, label) => {
    const loose = world(LOOSE, BEARING, rz(d, "lagerrad"));
    for (const [name, place] of [["antrieb", DRIVE], ["abtrieb", OUTPUT]] as const) {
      const at = (extra: number) => { const p = world(PINION, place.at, place.turn + rz(d, name) + extra); return Math.max(depth(p, loose), depth(loose, p)); };
      assert.ok(at(0) < 0.0001, `${name}: ${(at(0) * 1000).toFixed(2)} mm ineinander, ${label}`);
      assert.ok(at(1) > 0.0001 && at(-1) > 0.0001, `${name} greift nicht, ${label}`);
    }
  });
});

test("FA-E-32: kaputt: Lager leer, Stempel klemmt in der Nut, nichts läuft. Repariert: alles gerade und ruhig", () => {
  const d = start();
  d.sync(BROKEN, { snap: true });
  for (let i = 0; i < 50; i++) {
    d.update(0.0713);
    assert.ok(Math.abs(rz(d, "stempel") - RAM.tilt) < 0.6 && hub(d) === 0 && rz(d, "lagerrad") === 0 && rz(d, "spindel") === 0);
  }
  assert.deepEqual([d.shown.get("part:zahnrad-geoelt"), d.shown.get("part:presse-steht"), d.phase("presse").level], [0, 1, 0]);
  // Untere Außenecke des rechten Gleitschuhs, um die Kugel gekippt: stößt am Nutgrund an, geht aber nicht hindurch
  const [x, y] = [RAM.shoe, 1.404 - 0.08 - RAM.ball], corner = x * Math.cos(RAM.tilt * RAD) - y * Math.sin(RAM.tilt * RAD);
  assert.ok(corner < COLUMN.slot.floor && corner > COLUMN.slot.floor - 0.006, `Ecke bei ${corner}, Nutgrund ${COLUMN.slot.floor}`);
  d.sync(FIXED);
  d.update(9);
  assert.ok(Math.abs(rz(d, "stempel")) < 0.001, `Stempel steht ${rz(d, "stempel")} Grad schief`);
  assert.deepEqual([d.shown.get("part:zahnrad-geoelt"), d.shown.get("part:presse-steht")], [1, 0]);
});

test("FA-E-32: Aufschlag am gebauten Asset: Stempel sitzt auf dem Wachs auf, das Relief füllt nur die Vertiefung", async () => {
  const { kit } = createKit("siegelpresse"), root = await asset.build(kit), node = (name: string) => { let found: Object3D | undefined; root.traverse((o) => { if (o.name === name) found = o; }); return found!; };
  const heights = (o: Object3D, only?: (p: Vector3) => boolean) => { const list: number[] = [], p = new Vector3(); o.updateWorldMatrix(true, true); o.traverse((m) => { const g = (m as Mesh).geometry; if (g) for (let i = 0; i < g.attributes.position.count; i++) { p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.matrixWorld); if (!only || only(p)) list.push(p.y); } }); return list; };
  const pose = (d: Drives) => { for (const name of ["stempel", "wachs", "praegung"]) node(`pivot:${name}`).position.y += d.offsets.get(`pivot:${name}`)!.y; };
  const low = (list: number[]) => Math.min(...list), high = (list: number[]) => Math.max(...list);
  assert.ok(Math.abs(low(heights(node("pivot:stempel"))) - DIE.bottom) < 1e-6);
  assert.ok(high(heights(node("pivot:praegung"))) < high(heights(node("pivot:wachs"))) - 0.004, "Relief schaut vor dem ersten Schlag heraus");
  const d = start();
  d.sync(FIXED, { snap: true });
  d.update(0.28 * beat);
  pose(d);
  const stamp = low(heights(node("pivot:stempel"))), wax = high(heights(node("pivot:wachs"))), seal = high(heights(node("pivot:praegung")));
  assert.ok(Math.abs(stamp - STRIKE) < 1e-6 && Math.abs(wax - STRIKE) < 1e-6, `Stempel ${stamp}, Wachs ${wax}`);
  assert.ok(Math.abs(seal - STRIKE - WAX.relief) < 1e-6);
  // Vertiefung im Stempel ist überall tiefer als das Relief hoch
  const recess = high(heights(node("pivot:stempel"), (p) => Math.hypot(p.x, p.z) < 0.02 && p.y < STRIKE + 0.02));
  assert.ok(recess > seal + 0.001, `Vertiefung ${recess}, Relief ${seal}`);
});
