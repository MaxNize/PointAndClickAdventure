// Gedeckte Tafel, Stühle und Kronleuchter: Was die Bilder nicht zeigen, wenn sich ein Maß oder ein Name verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { type AssetDef, createKit } from "../kit/index.ts";
import kronleuchter, { candleSpots } from "../anwesen-kronleuchter/index.ts";
import stuehle from "../anwesen-stuehle/index.ts";
import tafel from "../anwesen-tafel/index.ts";
import gedeck from "./index.ts";
import { PLATE } from "./place.ts";
import { SEATS, TABLE } from "./plan.ts";

type Grey = { box: [number, number, number]; at: [number, number, number] };
const base = JSON.parse(readFileSync(new URL("../../kapitel2/world3d/anwesen/base.json", import.meta.url), "utf8")) as { assets: { id: string; elevation?: number; grey: Grey[] }[] };
const asset = (id: string) => base.assets.find((a) => a.id === id)!, greys = (id: string) => asset(id).grey;
const build = async (def: AssetDef): Promise<Object3D> => { const root = await def.build(createKit(def.id).kit); root.updateMatrixWorld(true); return root; };
const [table, dishes, chairs, light] = await Promise.all([tafel, gedeck, stuehle, kronleuchter].map(build)) as [Object3D, Object3D, Object3D, Object3D];
const meshes = (root: Object3D): Mesh[] => { const list: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot:")) list.push(o as Mesh); }); return list; };
const hits = (root: Object3D, from: Vector3, to: Vector3) => new Raycaster(from, to.clone().normalize(), 0, 9).intersectObjects(meshes(root), false);

test("FA-E-32 Tafel: Teller, Stühle und Lehnen stehen, wo die grauen Kästen es vorgeben", () => {
  const plates = greys("anwesen-gedeck").filter((g) => g.box[0] === 0.25), backs = greys("anwesen-stuehle").filter((g) => Math.min(g.box[0], g.box[2]) === 0.05), seats = greys("anwesen-stuehle").filter((g) => g.box[0] === 0.44);
  assert.equal(plates.length, SEATS.length);
  for (const s of SEATS) {
    assert.ok(plates.some((g) => g.at[0] === s.plate[0] && g.at[2] === s.plate[1]), `kein Kasten für den Teller ${s.who}`);
    assert.ok(seats.some((g) => g.at[0] === s.chair[0] && g.at[2] === s.chair[1]), `kein Kasten für den Stuhl ${s.who}`);
    const back = backs.find((g) => Math.hypot(g.at[0] - s.chair[0], g.at[2] - s.chair[1]) < 0.25)!;
    assert.deepEqual([back.at[1] + back.box[1] / 2, Math.max(back.box[0], back.box[2])], s.back, `Lehne ${s.who}`);
    const top = hits(chairs, new Vector3(back.at[0], 3, back.at[2]), new Vector3(0, -1, 0))[0]!.point.y;
    assert.ok(top > s.back[0] - 0.06 && top <= s.back[0] + 0.001, `Lehne ${s.who} endet bei ${top.toFixed(3)}`);
  }
});

test("FA-E-32 Tafel: Kein Stuhl steckt im Leinen, das Tuch reicht bis knapp über den Boden", () => {
  for (const mesh of meshes(chairs)) { const p = mesh.geometry.attributes.position!; for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) > TABLE.x || Math.abs(p.getZ(i)) > TABLE.z, `Stuhl bei ${p.getX(i).toFixed(2)}/${p.getZ(i).toFixed(2)} im Tisch`); }
  const all = meshes(table).reduce((b, m) => b.expandByObject(m), new Box3()); assert.ok(all.min.y >= 0 && all.min.y < 0.01);
  // Höher als der Boden eines Platztellers darf keine Falte stehen, sonst sticht sie hindurch
  assert.ok(all.max.y < TABLE.y + 0.004, `Tuch bis ${all.max.y.toFixed(4)}`);
});

test("FA-E-32 Gedeck: Die Flammen stehen 1,03 m über dem Boden, die Marken in ihrer Mitte", () => {
  const up = asset("anwesen-gedeck").elevation!, flame = meshes(dishes).find((m) => `${(m.material as { name: string }).name}`.endsWith("leuchten-orange"))!, box = new Box3().setFromObject(flame);
  assert.ok(up + box.min.y < 1.03 && up + box.max.y > 1.03 && up + box.max.y < 1.07);
  for (const [name, x] of [["anchor:kerze-1", -1.8], ["anchor:kerze-2", 1.8]] as const) { const at = dishes.getObjectByName(name)!.getWorldPosition(new Vector3()); assert.deepEqual([at.x, +(at.y + up).toFixed(3), at.z], [x, 1.03, 0]); }
});

test("FA-E-32 Gedeck: Der leere Teller ist ein eigenes Teil und liegt nur auf Guttas Platz", () => {
  const { signals } = JSON.parse(readFileSync(new URL("../../kapitel2/world3d/anwesen/dinge.json", import.meta.url), "utf8")) as { signals: Record<string, { drives: { node: string }[] }> };
  const part = dishes.getObjectByName(signals["teller-leer"]!.drives[0]!.node)!, box = new Box3().setFromObject(part), [gutta] = SEATS;
  assert.ok(box.min.x > gutta!.plate[0] - 0.34 && box.max.x < gutta!.plate[0] + 0.34 && box.min.z > -0.34 && box.max.z < 0.34 && box.min.y >= -0.0005);
  // Auf allen anderen Tellern liegt Essen, auf seinem nicht
  for (const s of SEATS) { part.visible = false; const rest = meshes(dishes).filter((m) => !part.getObjectById(m.id)), [hit] = new Raycaster(new Vector3(s.plate[0], 0.05, s.plate[1]), new Vector3(0, -1, 0)).intersectObjects(rest, false); assert.equal(hit!.point.y > PLATE.floor + 0.0005, s !== gutta, s.who); }
});

test("FA-E-32 Kronleuchter: sechzig Kerzen, die Mitte ist für die Lampen frei, oben berührt er die Decke", () => {
  assert.equal(candleSpots().length, 60);
  const box = new Box3().setFromObject(light), up = asset("anwesen-kronleuchter").elevation!; assert.ok(Math.abs(up + box.max.y - 5) < 0.001);
  // Von 30 cm neben der Achse bis zur Achse steht auf Höhe der Lampen nichts. Von innen nach außen gemessen sähe der Strahl keine Rückseiten.
  for (const y of [3.4, 3.75, 3.9]) for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, side = new Vector3(Math.sin(a), 0, Math.cos(a)), [hit] = new Raycaster(side.clone().multiplyScalar(0.3).setY(y - up), side.clone().negate(), 0, 0.6).intersectObjects(meshes(light), false);
    assert.ok(!hit, `bei ${i * 15}° steht auf ${y} m etwas ${(0.3 - (hit?.distance ?? 0)).toFixed(2)} m neben der Lampe`);
  }
});

test("FA-E-32 Tafel: Die Klickkörper für Tisch, Stuhl und Leuchter sind da", () => {
  assert.ok(table.getObjectByName("hotspot:hotspot-tisch") && light.getObjectByName("hotspot:hotspot-kronleuchter"));
  const at = new Box3().setFromObject(chairs.getObjectByName("hotspot:hotspot-stuhl")!).getCenter(new Vector3()); assert.ok(Math.abs(at.x + 3.1) < 0.01 && Math.abs(at.z) < 0.01);
});
