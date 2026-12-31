// Der Krater: Kamm unter der Stadt, aber hoch genug für ihre Füße, nirgends ein Loch zum Himmel, zwei gleiche Netze in verschiedenen Farben.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type BufferGeometry, type Mesh, type Object3D, PerspectiveCamera, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { SUN } from "../platz-abend-himmel/tones.ts";
import hull from "../platz-abend-huelle/index.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { slabs } from "./debris.ts";
import { ground } from "./ground.ts";
import asset from "./index.ts";
import { away, CEILING, formOf, polar } from "./plan.ts";

const made = async (one: typeof asset): Promise<Object3D> => { const root = await one.build(createKit(one.id).kit); root.updateMatrixWorld(true); return root; };
const nets = (root: Object3D): BufferGeometry[] => { const out: BufferGeometry[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) out.push((o as Mesh).geometry); }); return out; };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend", file), "utf8"));
const root = await made(asset), [plain, second] = nets(root) as [BufferGeometry, BufferGeometry], points = plain.attributes.position!;

test("FA-E-32: Der Kamm des Kraters verdeckt die Stadt nicht, liegt überall höher als ihre Füße und ist unruhig", () => {
  for (let i = 0; i < points.count; i++) assert.ok(points.getY(i) <= CEILING, `${points.getY(i).toFixed(2)} bei x ${points.getX(i).toFixed(1)}`);
  // Der Kamm selbst, ohne Platten: Zwischen ihnen sähe man sonst die Füße der Häuser.
  const { kit } = createKit(asset.id), bare = ground(kit, formOf(kit.noise)).done().attributes.position!, tops = Array.from({ length: 200 }, () => -99);
  for (let i = 0; i < bare.count; i++) {
    const [a] = polar(bare.getX(i), bare.getZ(i)), k = Math.floor((a / 1.3 + 1) * 100);
    if (k >= 0 && k < 200) tops[k] = Math.max(tops[k]!, bare.getY(i));
  }
  tops.forEach((top, k) => assert.ok(top > -1.5, `Abschnitt ${k}: ${top.toFixed(2)}`));
  assert.ok(Math.max(...tops) - Math.min(...tops) > 0.3);
});
test("FA-E-32: In keiner Ansicht des Abendplatzes scheint unter dem Kamm der Himmel durch", async () => {
  const solid = solidOf(plain, ...nets(await made(hull as typeof asset))), saved = read("cameras.json").cameras as Record<string, { position: V3; target: V3; fov: number }>, total = (x: number) => ({ position: [x, 1.35, 13.6] as V3, target: [x, 1.8, 1.6] as V3, fov: 34 });
  for (const [name, view] of Object.entries({ ...saved, "Totale links": total(4.5), "Totale rechts": total(7.5) })) {
    const c = new PerspectiveCamera(view.fov, 16 / 9, 0.1, 100), d = new Vector3();
    c.position.set(...view.position); c.lookAt(...view.target); c.updateMatrixWorld();
    for (let u = -1; u <= 1; u += 0.02) for (let v = -1; v <= 1; v += 0.02) {
      d.set(u, v, 0.5).unproject(c).sub(c.position).normalize();
      // Der tiefste Kamm liegt bei y −1,5 und mindestens 24 m entfernt.
      if (d.y < (-1.5 - view.position[1]) / 24) assert.ok(solid.hit(...view.position, d.x, d.y, d.z, 60), `${name}: Loch bei ${u.toFixed(2)}/${v.toFixed(2)}`);
    }
  }
});
test("FA-E-32: Die aufgeworfenen Platten kippen vom Einschlag weg", () => {
  const { kit } = createKit("platz-abend-krater"), g = slabs(kit, formOf(kit.noise)).done(), p = g.attributes.position!, n = g.attributes.normal!;
  let sum = 0, many = 0;
  for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.35) { const [x, , z] = away(p.getX(i), p.getZ(i)); sum += n.getX(i) * x + n.getZ(i) * z; many++; }
  assert.ok(sum / many > 0.12, (sum / many).toFixed(2));
});
test("FA-E-34: Auf der Stufe des Kraters liegen helle Streifen neben langen Schatten, Wände zur Kamera hin sind dunkel", () => {
  const color = plain.attributes.color!, normal = plain.attributes.normal!, flat: number[] = [], wall: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)], n = new Vector3().fromBufferAttribute(normal, i);
    if (Math.abs(x - 6) > 22 || z > -20) continue;
    if (n.y > 0.95 && y < -1.5 && y > -5) flat.push(color.getX(i)); else if (n.dot(new Vector3(...SUN)) < -0.4) wall.push(color.getX(i));
  }
  const lit = flat.filter((v) => v > 0.5).length / flat.length, dark = flat.filter((v) => v < 0.3).length / flat.length, mean = wall.reduce((s, v) => s + v, 0) / wall.length;
  assert.ok(lit > 0.12 && dark > 0.3, `hell ${lit.toFixed(2)}, dunkel ${dark.toFixed(2)}`);
  assert.ok(mean < 0.28, `Wände ${mean.toFixed(2)}`);
});
test("FA-E-34: Beide Fassungen des Kraters sind dasselbe Netz mit höchstens 90.000 Dreiecken, gezeichnet wird immer nur eine", () => {
  assert.deepEqual(root.children.map((o) => o.name), ["part:krater", "part:krater-a"]);
  assert.ok(plain.index!.count / 3 <= 90_000);
  assert.deepEqual(plain.index!.array, second.index!.array);
  assert.notDeepEqual(plain.attributes.color!.array, second.attributes.color!.array);
  // Die vordere blendet weich ein, die hintere steht ohne eigenen Antrieb. Voll da, verdeckt sie die hintere.
  assert.deepEqual(read("effekte.json").covers.krater, ["part:krater-m", "part:krater-a", "part:krater"]);
  const { parts, signals } = read("licht.json"), drives = [...Object.values(parts), ...Object.values(signals)].flatMap((o) => (o as { drives: { node?: string; fadeMs?: number }[] }).drives).filter((d) => d.node?.startsWith("part:krater"));
  assert.deepEqual(drives.map((d) => d.node), ["part:krater-a", "part:krater-m"]);
  assert.ok(drives[0]!.fadeMs! >= 1000);
});
