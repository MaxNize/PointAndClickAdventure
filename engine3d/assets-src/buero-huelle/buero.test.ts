// Büro: Hülle, Fenster, Tür und Hof passen aneinander, und unter der Tür bleibt genau der Spalt, durch den das Ganglicht fällt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FrontSide, type Material, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createRoomDrives } from "../../src/world/drives.ts";
import { composeRooms } from "../../src/world/room3d.ts";
import fenster from "../buero-fenster/index.ts";
import hof, { YARD } from "../buero-gegenueber/index.ts";
import tuer, { SHOES } from "../buero-tuer/index.ts";
import { createKit } from "../kit/index.ts";
import { shell } from "../professorenzimmer-huelle/box.ts";
import huelle from "./index.ts";
import { DADO, DOOR, HALL, ROOM, WINDOW } from "./measures.ts";
import { runsOf } from "./timber.ts";

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(3)} statt ${b}`);
const BASE = "world3d/buero/base.json", read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8"));
const { room } = composeRooms({ [BASE]: read(BASE) }).rooms.get("buero")!, def = read("content/rooms/buero/room.json");
const pose = (name: string) => { const m = room.motions[name]; assert.ok(m?.type === "pose"); return m; };
/** Alle Punkte der Netze ohne Klickkörper, in Asset-Koordinaten */
function points(root: Object3D): Vector3[] {
  const out: Vector3[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { const at = (o as Mesh).geometry?.getAttribute("position"); if (at && !o.name.startsWith("hotspot:")) for (let i = 0; i < at.count; i++) out.push(new Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)); });
  return out;
}

test("FA-E-32: Nichts von der Hülle steht im Licht von Tür und Fenster", () => {
  const all = points(huelle.build(createKit("buero-huelle").kit) as Object3D), e = 0.012;
  const inDoor = all.filter((p) => p.x > -DOOR.deep && p.x < 0.3 && Math.abs(p.z - DOOR.z) < DOOR.half - e && p.y > 0.006 && p.y < DOOR.height - e);
  const inWindow = all.filter((p) => p.x > ROOM.w - 0.3 && p.x < ROOM.w + WINDOW.deep && Math.abs(p.z - WINDOW.z) < WINDOW.half - e && p.y > WINDOW.low + 0.03 && p.y < WINDOW.top - e);
  assert.deepEqual([inDoor.length, inWindow.length], [0, 0]);
});
test("FA-E-32: Das Getäfel setzt an der Tür aus und bleibt unter dem Fenster unter der Bank", () => {
  assert.ok(runsOf("left").every(({ from, to }) => to < ROOM.d - DOOR.z - DOOR.half || from > ROOM.d - DOOR.z + DOOR.half));
  const under = runsOf("right").filter(({ from, to }) => to > WINDOW.z - WINDOW.half && from < WINDOW.z + WINDOW.half);
  assert.ok(under.length === 1 && under[0]!.top < WINDOW.low && DADO.top > WINDOW.low);
});
test("FA-E-32: Fenster und Tür füllen ihre Öffnung", () => {
  const glass = shell(fenster), door = shell(tuer, "pivot:tuerblatt");
  near(glass.max[0], WINDOW.half, 0.01, "Fenster, halbe Breite"); near(glass.min[1], WINDOW.low, 0.01, "Fenster unten"); near(glass.max[1], WINDOW.top, 0.01, "Fenster oben");
  near(door.min[1], DOOR.gap, 0.002, "Spalt unter dem Blatt"); assert.ok(door.max[1] < DOOR.height);
});
test("FA-E-32: Der Hof liegt hinter dem Fenster und reicht höher und tiefer als die Öffnung", () => {
  const { min, max } = shell(hof);
  assert.ok(min[0] > ROOM.w + WINDOW.deep && min[1] < WINDOW.low - 2 && max[1] > WINDOW.top + 4 && YARD.x - ROOM.w === 9);
});
test("FA-E-31: Angelehnt steht das Blatt fast zu, offen lässt es Platz für jemanden in der Tür", () => {
  const leaf = pose("buero-tuerblatt"), hinge = new Vector3(DOOR.half, 0, 0.045), end = new Vector3(-2 * DOOR.half, 0, 0);
  const tip = (deg: number) => { const p = end.clone().applyAxisAngle(new Vector3(0, 1, 0), (deg * Math.PI) / 180).add(hinge); return { x: p.z, z: DOOR.z - p.x }; };
  assert.ok(tip(leaf.a.ry!).x < 0.13, "angelehnt");
  const guest = def.characters.find((c: { x: number; visibleIf: { flag?: string } }) => c.visibleIf.flag === "k2.w19.tuer-auf"), open = tip(leaf.b.ry!);
  assert.ok(Math.hypot(open.x - guest.x / 200, open.z - guest.y / 200) > 0.4, "offen");
});
test("FA-E-31: Die Schuhe stehen im Gang, und ihr Schatten bleibt vor und nach dem Rücken im Spalt", () => {
  const lamp = { x: -1, z: 0 }, move = pose("buero-schuhe").b.x!, { min, max } = shell(tuer, "part:tuer-schatten"), depth = (min[2] + max[2]) / 2, grow = -lamp.x / (depth - lamp.x);
  assert.ok(max[2] < -0.05 && min[2] > -DOOR.deep - HALL.deep, "hinter dem Blatt");
  for (const at of [0, move]) assert.ok(Math.max(Math.abs(min[0] + at), Math.abs(max[0] + at)) * grow < DOOR.half, `Verschiebung ${at}`);
  near(move, -2 * SHOES.x, 0.03, "gleich weit links und rechts der Mitte");
});
test("FA-E-31: Die Schuhe erscheinen mit show und rücken mit pose in unter einer Sekunde, nach dem Laden stehen sie sofort richtig", () => {
  const flags = (...names: string[]) => ({ flags: new Set(["zeit.s4w19", ...names]), inventory: new Map<string, number>() }), ALONE = "k2.w19.allein", MOVED = "k2.w19.gebetstag", OPEN = "k2.w19.tuer-auf";
  const drives = createRoomDrives(room, def), now = () => [drives.shown.get("part:tuer-schatten"), drives.offsets.get("pivot:tuer-schuhe")!.x, (drives.offsets.get("pivot:tuerblatt")!.ry * 180) / Math.PI] as [number, number, number];
  const expect = (want: number[], by = 0.01) => now().forEach((v, i) => near(v, want[i]!, by * (i === 2 ? 100 : 1), ["sichtbar", "gerückt", "Blatt"][i]!));
  drives.sync(flags(), { snap: true }); expect([0, 0, 4]);
  drives.sync(flags(ALONE)); for (let i = 0; i < 60; i++) drives.update(1 / 60); expect([1, 0, 4]);
  drives.sync(flags(ALONE, MOVED)); drives.update(0.15); const [there, half] = now();
  assert.ok(there === 1 && half < -0.02 && half > -0.4, `unterwegs: ${half}`);
  for (let i = 0; i < 51; i++) drives.update(1 / 60); expect([1, pose("buero-schuhe").b.x!, 4], 0.02);
  createRoomDrives(room, def); drives.sync(flags(ALONE, MOVED, OPEN), { snap: true }); expect([0, pose("buero-schuhe").b.x!, 98]);
});
test("FA-E-34: Die Sonne kommt nirgends von außen in den Gang", () => {
  const { position, target } = read("world3d/buero/lights.json").lights.sonne as Record<"position" | "target", [number, number, number]>, sun = new Vector3(...position).sub(new Vector3(...target)).normalize();
  const root = huelle.build(createKit("buero-huelle").kit) as Object3D, casts: Mesh[] = [], ray = new Raycaster(), lit: string[] = [];
  root.updateMatrixWorld(true);
  // Wie die Schattenkarte: Es zählt nur, was Schatten wirft und der Sonne den Rücken zeigt. Vom Gang aus ist das die Vorderseite.
  root.traverse((o) => { const m = o as Mesh; if (m.geometry && m.userData.castShadow !== false && !m.name.startsWith("hotspot:")) { (m.material as Material).side = FrontSide; casts.push(m); } });
  for (let z = HALL.from + 0.02; z < HALL.to; z += 0.04) for (const y of [0.05, 1.2, 2.5]) {
    ray.set(new Vector3(-DOOR.deep - HALL.deep + 0.01, y, z), sun);
    // Durch die Türöffnung darf sie: Dort steht das Blatt, das gehört zu `buero-tuer`.
    const at = ray.ray.at((HALL.deep - 0.01) / sun.x, new Vector3()), open = Math.abs(at.z - DOOR.z) < DOOR.half + 0.03 && at.y < DOOR.height + 0.03;
    if (!open && !ray.intersectObjects(casts, false).length) lit.push(`${y}/${z.toFixed(2)}`);
  }
  assert.deepEqual(lit, []);
});
