// Der abgetragene Ring: Umriss, freie Köpfe, dichte Mauer, zwei gleiche Netze in verschiedenen Farben.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type BufferGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { SUN } from "../platz-abend-himmel/tones.ts";
import { arch, openAt } from "../platz-ring/bay.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import asset from "./index.ts";
import { CEILING, frameOf, halfOf, POSTS, RIGHT, STOREYS } from "./plan.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend", file), "utf8"));
const root = await asset.build(createKit(asset.id).kit) as Object3D, nets: BufferGeometry[] = [];
root.traverse((o) => { if ((o as Mesh).isMesh) nets.push((o as Mesh).geometry); });
const [plain, second] = nets as [BufferGeometry, BufferGeometry], points = plain.attributes.position!, solid = solidOf(plain);
const GUTTA: V3 = read("cameras.json").cameras["gespraech-s6w5-ankunft-cognitio-gutta-professor"].position, TOTALS: V3[] = [[4.75, 1.35, 13.6], [5.88, 1.35, 13.6], [6, 1.35, 10.4], [3.96, 1.45, 8.2]];
/** Trifft der Blick von `eye` durch `to` den Ring? */
const blocked = (eye: V3, to: V3): boolean => { const d = new Vector3(...to).sub(new Vector3(...eye)).normalize(); return solid.hit(...eye, d.x, d.y, d.z, 60); };

test("FA-E-32: Der Ring ragt nirgends höher als 9 m, ist am Pfeiler x 19,3 am höchsten und fällt nach rechts ab", () => {
  const tops = POSTS.map(() => -99);
  for (let i = 0; i < points.count; i++) {
    const [x, y] = [points.getX(i), points.getY(i)];
    assert.ok(y <= CEILING, `${y.toFixed(2)} m bei x ${x.toFixed(1)}`);
    POSTS.forEach(([at], k) => { if (Math.abs(x - at) < 1.2) tops[k] = Math.max(tops[k]!, y); });
  }
  const [gone, ...standing] = tops;
  assert.ok(standing[0]! > 8.4, standing[0]!.toFixed(2));
  assert.ok(gone! < 1, `Links vom halben Bogen steht nichts mehr: ${gone!.toFixed(2)}`);
  for (let k = 1; k < standing.length; k++) assert.ok(standing[k]! < standing[k - 1]! - 0.4, standing.map((v) => v.toFixed(1)).join(" "));
});
test("FA-E-32: Im Gespräch mit Gutta steht hinter beiden Köpfen freier Himmel und der hohe Pfeiler dazwischen", () => {
  const heads: V3[] = [[7.1, 1.45, 4.7], [7.8, 1.45, 4.1]];
  for (const [x, y, z] of heads) for (const [dx, dy] of [[0, 0], [0, 0.12], [-0.08, 0.06], [0.08, 0.06]] as const) assert.ok(!blocked(GUTTA, [x + dx, y + dy, z]), `Kopf bei x ${x}`);
  for (const y of [0.5, 2, 3.5, 5, 7]) assert.ok(blocked(GUTTA, [POSTS[1]![0], y, POSTS[1]![1]]), `Pfeiler auf ${y} m`);
});
test("FA-E-32: Durch die Bögen des Rings sieht man den Himmel, durch die Mauer nirgends", () => {
  // Das zweite Joch hat zwei ganze Geschosse, das dritte eines.
  for (const [one, whole] of [[RIGHT[1]!, 2], [RIGHT[2]!, 1]] as const) for (const { low, high, half, spring, point } of STOREYS.slice(0, whole)) {
    const f = frameOf(one), side = halfOf(one), line = arch({ half, spring, point }, 13);
    for (const eye of [GUTTA, ...TOTALS]) {
      assert.ok(!blocked(eye, f(0, spring, -0.9)), `Bogen ab ${low} m ist zu`);
      for (let v = low + 0.4; v < high - 0.1; v += 0.09) for (let u = -side; u <= side; u += 0.007) if (Math.abs(u) > openAt(line, half, v) + 0.12) assert.ok(blocked(eye, f(u, v, 0)), `Loch bei ${u.toFixed(2)}/${v.toFixed(2)}`);
    }
  }
});
test("FA-E-34: Der Ring steht dunkel gegen den Himmel, nur Laibungen zur Sonne hin sind hell", () => {
  const color = plain.attributes.color!, normal = plain.attributes.normal!, front: number[] = [], lit: number[] = [], n = new Vector3(), sun = new Vector3(...SUN);
  for (let i = 0; i < points.count; i++) {
    n.fromBufferAttribute(normal, i);
    if (n.z > 0.85) front.push(color.getX(i)); else if (n.dot(sun) > 0.12 && Math.abs(n.y) < 0.3 && points.getY(i) > 0) lit.push(color.getX(i));
  }
  const mean = front.reduce((s, v) => s + v, 0) / front.length, bright = lit.filter((v) => v > 0.5).length / lit.length;
  assert.ok(mean < 0.24, `Vorderseiten ${mean.toFixed(2)}`);
  assert.ok(bright > 0.25, `helle Laibungen ${bright.toFixed(2)}`);
});
test("FA-E-34: Beide Fassungen des Rings sind dasselbe Netz mit höchstens 80.000 Dreiecken, gezeichnet wird immer nur eine", () => {
  assert.deepEqual(root.children.map((o) => o.name), ["part:heute-ring", "part:ring-a"]);
  assert.ok(plain.index!.count / 3 <= 80_000);
  assert.deepEqual(plain.index!.array, second.index!.array);
  assert.notDeepEqual(plain.attributes.color!.array, second.attributes.color!.array);
  assert.deepEqual(read("effekte.json").covers.ring, ["part:ring-m", "part:ring-a", "part:heute-ring"]);
  const { parts, signals } = read("licht.json"), drivesOf = (all: object) => Object.entries(all).flatMap(([name, { drives }]) => (drives as { node?: string; fadeMs?: number }[]).filter((d) => /ring/.test(d.node ?? "")).map((d) => ({ name, ...d })));
  // Früher stand der Ring ganz: Der Rest gehört zu `heute` und erscheint mit dem harten Schnitt.
  assert.deepEqual(drivesOf(parts), [{ name: "heute", do: "show", node: "part:heute-ring" }]);
  const [soft, dawn, ...others] = drivesOf(signals);
  assert.ok(soft!.name === "ferne-a" && soft!.node === "part:ring-a" && soft!.fadeMs! >= 1000 && !others.length);
  assert.deepEqual(dawn, { name: "licht-morgen", do: "show", node: "part:ring-m" });
});
