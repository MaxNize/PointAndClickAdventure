import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, BufferAttribute, PlaneGeometry, type BufferGeometry } from "three/webgpu";
import { addSnowBed, SNOW_BED } from "./snowBed.ts";

const beds = (g: BufferGeometry) => { addSnowBed(g); const bed = g.getAttribute(SNOW_BED); return Array.from({ length: bed.count }, (_, i) => bed.getX(i)); };
/** Waagerechtes Tuch, 20 cm, Ecken alle 5 mm. `up` sagt je Ecke, wie weit ihre Normale nach oben zeigt */
function cloth(up: (x: number) => number): BufferGeometry {
  const g = new PlaneGeometry(0.2, 0.2, 40, 40).rotateX(-Math.PI / 2), { position, normal } = g.attributes;
  for (let i = 0; i < position.count; i++) normal.setXYZ(i, Math.sqrt(1 - up(position.getX(i)) ** 2), up(position.getX(i)), 0);
  return g;
}

test("FA-E-82: Schmale Falten unterbrechen den Schnee nicht, ein breiter Hang schon", () => {
  const folded = beds(cloth((x) => (Math.abs(x) < 0.012 ? 0.1 : 1))), sloped = beds(cloth((x) => (x > 0 ? 0.1 : 1)));
  assert.ok(Math.min(...folded) > 0.6, Math.min(...folded).toFixed(2));
  assert.ok(Math.min(...sloped) < 0.12, Math.min(...sloped).toFixed(2));
});

test("FA-E-82: Die Unterseite eines dünnen Schirms löscht den Schnee auf der Oberseite nicht, Verdecktes bleibt frei", () => {
  const brim = new BoxGeometry(0.1, 0.004, 0.1, 20, 1, 20), bed = beds(brim), { normal } = brim.attributes;
  for (let i = 0; i < normal.count; i++) if (normal.getY(i) > 0.9) assert.ok(bed[i]! > 0.4, bed[i]!.toFixed(2));
  const dark = cloth(() => 1); // dunkles Leder: überall frei, aber dunkel gemalt
  dark.setAttribute("color", new BufferAttribute(new Float32Array(dark.attributes.position.count * 4).fill(0.29), 4));
  assert.ok(Math.min(...beds(dark)) > 0.99);
  const hidden = cloth(() => 1);
  hidden.setAttribute("color", new BufferAttribute(new Float32Array(hidden.attributes.position.count * 4), 4));
  assert.ok(Math.max(...beds(hidden)) === 0);
  assert.deepEqual(Object.values(beds(new PlaneGeometry(0.1, 0.1))), [0, 0, 0, 0]);
});
