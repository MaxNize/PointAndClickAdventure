import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry } from "three";
import { paintAO } from "./ao.ts";
import { bevelBox } from "./geom.ts";
import { finish, merge, place } from "./solid.ts";

/** Fläche in der Ebene z = 0, Maschen von `step` Metern. */
function sheet(width: number, height: number, step: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], nx = Math.round(width / step), ny = Math.round(height / step), w = nx + 1;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) points.push((i * width) / nx, (j * height) / ny, 0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i; if ((i + j) % 2) index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); else index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  return finish({ points, index });
}
/** Raumecke aus zwei Wänden, die ein Stück ineinander stecken. */
const corner = (step: number) => merge(place(sheet(3.2, 3.2, step), { at: [-0.02, 0, 0] }), place(sheet(3.2, 3.2, step), { at: [0, 0, 3.18], rotate: [0, 90, 0] }));
const open = (g: BufferGeometry, where: (x: number, y: number, z: number) => boolean) => { const p = g.attributes.position, c = g.attributes.color, out: number[] = []; for (let i = 0; i < p.count; i++) if (where(p.getX(i), p.getY(i), p.getZ(i))) out.push(c.getX(i)); return out; };
const OPTIONS = { distance: 0.5, growth: 0.06, detail: 0.2 };

test("FA-E-32: Verdeckung je Ecke: grobe Wände tragen keine, feine zeichnen die Raumecke", () => {
  const coarse = open(paintAO(corner(0.4), OPTIONS), () => true);
  assert.equal(Math.min(...coarse), 1, "Zacken: Auf Maschen von 40 cm liegt ein Verlauf von 50 cm");
  const g = paintAO(corner(0.08), OPTIONS), inner = open(g, (x, _, z) => z < 1e-4 && x > 0 && x < 0.1), away = open(g, (x, _, z) => z < 1e-4 && x > 0.6);
  assert.ok(Math.max(...inner) < 0.85, `Raumecke ${Math.max(...inner)}`);
  assert.ok(Math.min(...away) > 0.95, `freie Wand ${Math.min(...away)}`);
});

test("FA-E-32: Verdeckung je Ecke: Fugen langer Leisten und Schatten unter Kleinteilen bleiben", () => {
  // Zwei Bretter von 3 m mit einer Fuge dazwischen: Der Verlauf quer ist fein, längs gibt es keinen
  const boards = paintAO(merge(bevelBox(3, 0.1, 0.1, { bevel: 0 }), place(bevelBox(3, 0.1, 0.1, { bevel: 0 }), { at: [0, 0.12, 0] })), { distance: 0.5, growth: 0 });
  const seam = open(boards, (_, y) => y > 0.049 && y < 0.071);
  assert.ok(Math.min(...seam) < 0.8, `Fuge ${Math.min(...seam)}`);
  const box = paintAO(place(bevelBox(0.4, 0.4, 0.4, { bevel: 0 }), { at: [0, 0.2, 0] }), { distance: 0.3, ground: true });
  assert.ok(Math.min(...open(box, (x, y) => y < 0.01 && Math.abs(x) > 0.19)) < 0.75, "Schatten am Boden fehlt");
});

test("FA-E-32: Verdeckung je Ecke: Eine Platte, deren Rand im Rahmen steckt, wird nicht schwarz", () => {
  const frame = [[-1.55, 0, 0.2, 3.3], [1.55, 0, 0.2, 3.3], [0, -1.55, 3.3, 0.2], [0, 1.55, 3.3, 0.2]].map(([x, y, w, h]) => place(bevelBox(w, h, 0.2, { bevel: 0 }), { at: [x, y, 0] }));
  const plate = paintAO(merge(place(sheet(3, 3, 3), { at: [-1.5, -1.5, 0] }), ...frame), { distance: 0.3, growth: 0 });
  assert.ok(Math.min(...open(plate, (x, y, z) => z === 0 && Math.abs(Math.abs(x) - 1.5) < 1e-3 && Math.abs(Math.abs(y) - 1.5) < 1e-3)) > 0.9);
});
