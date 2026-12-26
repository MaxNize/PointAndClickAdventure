// Türöffnungen in den Wänden des Graukastens: jede Tür bekommt ihre eigene, auch mehrere in einer Kante des Umrisses.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { Mesh, Raycaster, Triangle, Vector3 } from "three/webgpu";
import type { Point } from "@engine/core/schema/index.ts";
import { DOOR_SIZE } from "./doors.ts";
import { buildGreyOutline } from "./greyOutline.ts";
import { noCanvas } from "./noCanvas.ts";
import { METERS_PER_UNIT as U } from "./roomShape.ts";
import type { Room3D } from "./schema.ts";

const HEIGHT = 3, LENGTH = 2400, DEPTH = 800, EXTRA: Point = [1200, 0];

/** Raum von 12 × 4 m, um `turn` Grad gedreht. Die Türen liegen in der Kante y = 0, `along` zählt von ihrem Anfang in Einheiten. */
function hall(t: TestContext, along: readonly number[], turn = 0, corner = false) {
  noCanvas(t);
  const a = (turn * Math.PI) / 180, spin = ([x, y]: Point): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const outline = ([[0, 0], ...(corner ? [EXTRA] : []), [LENGTH, 0], [LENGTH, DEPTH], [0, DEPTH]] as Point[]).map(spin);
  const root = buildGreyOutline({
    id: "probe", frame: { position: [0, 0, 0], rotationY: 0, height: HEIGHT, outline },
    doors: Object.fromEntries(along.map((_, i) => [`hotspot-${i}`, { asset: `tuer-${i}`, leaf: 80 }])), assets: along.map((x, i) => ({ id: `tuer-${i}`, at: spin([x, 0]) })),
  } as unknown as Room3D);
  root.updateMatrixWorld(true);
  const point = (p: Point, h: number) => { const [x, y] = spin(p); return new Vector3(x * U, h, y * U); };
  const out = point([0, -1], 0).normalize();
  /** Wie viele Flächen der Blick aus der Raummitte an dieser Stelle der Wand trifft */
  const hits = (x: number, h: number) => new Raycaster(point([x, 400], h), out).intersectObject(root, true).length;
  let area = 0;
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const { position } = o.geometry.attributes, face = new Triangle(), normal = new Vector3();
    for (let i = 0; i < position!.count; i += 3) {
      face.setFromAttributeAndIndices(position as never, i, i + 1, i + 2);
      if (Math.abs(face.getNormal(normal).y) < 0.1) area += face.getArea();
    }
  });
  return { hits, area };
}

const FULL = 2 * (LENGTH + DEPTH) * U * HEIGHT, HOLE = DOOR_SIZE.width * DOOR_SIZE.height;
const near = (found: number, wanted: number) => assert.ok(Math.abs(found - wanted) < 1e-3, `${found.toFixed(3)} m² Wand statt ${wanted.toFixed(3)}`);

for (const [name, doors] of [["eine Tür", [980]], ["zwei Türen", [1900, 500]], ["drei Türen", [1300, 2100, 400]]] as const) for (const turn of [0, 90, 33, 180]) {
  test(`FA-E-40: ${name} in einer Kante, um ${turn}° gedreht: jede hat ihre Öffnung, daneben und darüber steht die Wand genau einmal`, (t) => {
    const { hits, area } = hall(t, doors, turn), edge = DOOR_SIZE.width / 2 / U;
    for (const x of doors) {
      for (const side of [-0.95, 0.03, 0.95]) assert.equal(hits(x + side * edge, 1), 0, `Wand in der Tür bei ${x}`);
      for (const side of [-1.05, 1.05]) assert.equal(hits(x + side * edge, 1), 1, `keine Wand neben der Tür bei ${x}`);
      assert.equal(hits(x + 3, DOOR_SIZE.height + 0.1), 1, `keine Wand über der Tür bei ${x}`);
    }
    near(area, FULL - doors.length * HOLE);
  });
}

test("FA-E-40: eine zusätzliche Ecke zwischen den Türen ändert nichts, auch wenn eine Tür genau auf ihr steht", (t) => {
  for (const doors of [[980, 1500], [500, 1200, 1900]]) near(hall(t, doors, 0, true).area, FULL - doors.length * HOLE);
});

test("FA-E-40: Türen, die sich überschneiden, teilen sich eine Öffnung", (t) => {
  const { hits, area } = hall(t, [1000, 1100]);
  assert.deepEqual([900, 1050, 1200].map((x) => hits(x, 1)), [0, 0, 0]);
  assert.equal(hits(1053, DOOR_SIZE.height + 0.1), 1, "die Wand darüber steht nur einmal");
  near(area, FULL - HOLE - 100 * U * DOOR_SIZE.height);
});
