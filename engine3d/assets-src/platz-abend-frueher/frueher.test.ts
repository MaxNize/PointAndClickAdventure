// Die Erinnerung am Abendplatz: derselbe Stein wie in Kapitel 1, derselbe Ring wie heute, und aus der Ankunft sieht man nichts von heute.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type BufferGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import * as today from "../platz-abend-ring/plan.ts";
import { STONE } from "../platz-huelle/plan.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { cracks, CUT } from "../platz-stein/cracks.ts";
import { footOf } from "../platz-stein/stone.ts";
import { bankAt } from "./guards.ts";
import asset from "./index.ts";
import { BANK, EYE, GUARD, GUARDS, LEFT, OLD, RIGHT, VIEW } from "./plan.ts";
import { framed } from "./ring.ts";
import { formOf } from "./stone.ts";

type Look = { cameras: Record<string, { position: V3; target: V3; fov: number; follow: { center: number; factor: number } }> };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend", file), "utf8"));
const build = async (id: string): Promise<Object3D> => { const root = (await import(`../${id}/index.ts`)).default.build(createKit(id).kit) as Object3D; root.updateMatrixWorld(true); return root; };
const meshes = (root: Object3D, skip = /^hotspot/): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && !skip.test(o.parent!.name)) out.push(o as Mesh); }); return out; };
const netsOf = (root: Object3D): BufferGeometry[] => meshes(root).map((o) => o.geometry.clone().applyMatrix4(o.matrixWorld));
const root = await build(asset.id), nets = netsOf(root), solid = solidOf(...nets);
const [rock, , glow] = nets as [BufferGeometry, BufferGeometry, BufferGeometry];
/** Im Bild von `EYE`: quer und hoch, der Rand liegt bei 1 */
const onScreen = ([x, y, z]: V3): [number, number] => { const far = EYE[2] - z; return [(x - EYE[0]) / far / VIEW.wide, ((y - EYE[1]) / far - VIEW.lean) / VIEW.tall]; };
const hides = (by: ReturnType<typeof solidOf>, [x, y, z]: V3): boolean => { const d = new Vector3(x - EYE[0], y - EYE[1], z - EYE[2]), far = d.length(); d.divideScalar(far); return Boolean(by.hit(...EYE, d.x, d.y, d.z, far - 0.05)); };
const pointsOf = (g: BufferGeometry): V3[] => { const p = g.attributes.position!; return Array.from({ length: p.count }, (_, i): V3 => [p.getX(i), p.getY(i), p.getZ(i)]); };

test("FA-E-32: Die Erinnerung ist für die Ansicht gebaut, in der Vita ankommt", () => {
  const { position, target, fov, follow } = (read("base.json") as Look).cameras.standard!;
  assert.ok(Math.abs(EYE[0] - follow.center) <= 1.5 && EYE[1] === position[1] && EYE[2] === position[2]);
  assert.ok(Math.abs(Math.tan((fov * Math.PI) / 360) - VIEW.tall) < 1e-3 && Math.abs((VIEW.tall * 16) / 9 - VIEW.wide) < 1e-3);
  assert.ok(Math.abs((target[1] - position[1]) / (position[2] - target[2]) - VIEW.lean) < 1e-3);
});

test("FA-E-32: Es ist der Stein aus Kapitel 1: gleiche Bruchflächen, und jede Glut liegt auf einem seiner Risse", () => {
  const { height } = formOf(), foot = footOf(createKit("platz-stein").kit);
  // Bis auf ausgebrochene Kanten, dort liegt er in Kapitel 1 um bis zu 90 cm tiefer, stimmt er auf den Millimeter.
  const off = Array.from({ length: 113 }, (_, i) => foot(STONE.at[0] - 28 + i / 2) - Math.max(...[-3, -2, -1, 0].map((y) => height(i / 2 - 28, y))));
  assert.ok(off.every((v) => v < 0.001 && v > -0.9) && off.filter((v) => Math.abs(v) < 0.001).length > 55, off.map((v) => v.toFixed(2)).join(" "));
  const { kit } = createKit("platz-stein"), { near } = cracks(kit, kit.rng("incendium-nah")), color = rock.attributes.color!, old = ([x, y]: V3) => [(x - OLD.at[0]) / OLD.by, (y - OLD.at[1]) / OLD.by] as const;
  // Der helle Kern als Band, dazu alles, was im Fels glühend gemalt ist. Die Flammen der Schalen stehen tiefer.
  const stone = [...pointsOf(glow).map(old).filter(([, y]) => y > 8), ...pointsOf(rock).filter((_, i) => color.getX(i) > 0.9).map(old)];
  assert.ok(stone.length > 1500, `${stone.length} Ecken`);
  for (const [x, y] of stone) assert.ok(near(x, y).n < CUT.rim, `Glut neben dem Riss bei ${x.toFixed(1)}/${y.toFixed(1)}`);
});

test("FA-E-32: Der Ring von früher steht auf denselben Pfeilern wie sein Rest von heute", () => {
  const posts = (bays: readonly today.Bay[]) => bays.map(({ from, to }) => [from, to]);
  assert.deepEqual(posts(RIGHT), posts(today.RIGHT));
  assert.deepEqual(LEFT[0]!.from, today.LEFT[1]!.from); assert.deepEqual(LEFT[0]!.to, today.LEFT[1]!.to);
});

test("FA-E-32: Der Stein füllt das Bild und ragt oben hinaus, an beiden Seiten bleibt Himmel für seinen Umriss", () => {
  const body = solidOf(rock), seen = (u: number, v: number) => Boolean(body.hit(...EYE, u * VIEW.wide, v * VIEW.tall + VIEW.lean, -1, 90));
  const rows = [0.95, 0.7, 0.4, 0.1].map((v) => Array.from({ length: 81 }, (_, i) => i / 40 - 1).filter((u) => seen(u, v)));
  rows.forEach((row, i) => { assert.ok(row.length > (i ? 54 : 42), `Reihe ${i}: ${row.length} von 81`); assert.ok(row[0]! > -0.97 && row.at(-1)! < 0.97, `Reihe ${i}: kein Himmel daneben`); });
});

test("FA-E-32: Vom Krater von heute ist in der Erinnerung nichts zu sehen", async () => {
  const ground = solidOf(...netsOf(await build("platz-abend-huelle"))), crater = await build("platz-abend-krater");
  const open = netsOf(crater.getObjectByName("part:krater")!).flatMap(pointsOf).filter((p) => { const [u, v] = onScreen(p); return Math.abs(u) < 1 && Math.abs(v) < 1 && !hides(solid, p) && !hides(ground, p); });
  assert.deepEqual(open.slice(0, 3), []);
});

test("FA-E-32: Vier Wachen stehen winzig vor dem Stein, ganz im Bild und über der Brüstung", () => {
  const { kit } = createKit(asset.id), wall = onScreen([0, 0.79, 0.86])[1];
  assert.equal(GUARDS.length, 4);
  for (const { x } of GUARDS) {
    const y = bankAt(kit, x), feet = onScreen([x, y, BANK.z]), head = onScreen([x, y + 2.02 * GUARD, BANK.z]), tall = (head[1] - feet[1]) * 540;
    assert.ok(Math.abs(feet[0]) < 0.94 && feet[1] > wall, `Wache bei ${x}: Füße bei ${feet.map((v) => v.toFixed(2)).join("/")}`);
    assert.ok(tall > 30 && tall < 60, `Wache bei ${x}: ${tall.toFixed(0)} Bildpunkte`);
  }
});

test("FA-E-32: Die Erinnerung schaltet als Ganzes und hart, alles darin ist gemalt und wirft keinen Schatten", () => {
  assert.deepEqual(read("licht.json").parts.frueher, { drives: [{ do: "show", node: "part:frueher" }] });
  for (const mesh of meshes(root)) {
    let named = false;
    for (let p: Object3D | null = mesh; p; p = p.parent) named ||= p.name === "part:frueher";
    assert.ok(named && mesh.geometry.userData.painted && !mesh.castShadow);
  }
  assert.ok(pointsOf(nets[1]!).filter((p) => framed(p)).length > 5000);
});
