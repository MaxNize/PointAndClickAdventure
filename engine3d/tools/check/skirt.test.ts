// Rockmessung (FA-E-35): Die Fächer sparen nur Zeit. Fehlte dort ein Dreieck, übersähe die Prüfung ein Bein, das durch den Rock steht.
import assert from "node:assert/strict";
import test from "node:test";
import { createCells } from "./skirtCells.ts";

const AXIS = { x: 0.3, z: -0.2 };
/** Ecke in dieser Richtung (Grad), so weit von der Achse und so hoch */
const at = (degrees: number, far: number, y: number) => { const t = (degrees * Math.PI) / 180; return [AXIS.x + Math.cos(t) * far, y, AXIS.z + Math.sin(t) * far] as const; };
type Corner = ReturnType<typeof at>;
/** Findet ein Punkt das Dreieck? */
function finder(corners: readonly [Corner, Corner, Corner]) {
  const cells = createCells(AXIS);
  cells.add(Float64Array.from(corners.flat()), 0, 1, 2);
  return (x: number, y: number, z: number) => { let found = 0; cells.near(x, y, z, () => { found++; }); return found; };
}

test("FA-E-35: Wer in Richtung und Höhe hinter einem Rockdreieck liegt, findet es genau einmal, auch über die Naht bei 180 Grad hinweg", () => {
  for (let turn = 0; turn < 360; turn += 7.3) for (const wide of [0.001, 1, 20, 95, 170]) {
    const corners = [at(turn, 0.2, 0.7), at(turn + wide, 0.35, 0.72), at(turn + wide / 3, 0.5, 0.61)] as const, find = finder(corners);
    for (let i = 0; i <= 12; i++) for (let j = 0; i + j <= 12; j++) {
      const share = [i / 12, j / 12, (12 - i - j) / 12], [x, y, z] = [0, 1, 2].map((k) => corners.reduce((sum, corner, c) => sum + corner[k]! * share[c]!, 0)) as [number, number, number];
      // Der Punkt selbst und einer weiter draußen in derselben Richtung
      for (const far of [1, 1.7]) assert.equal(find(AXIS.x + (x - AXIS.x) * far, y, AXIS.z + (z - AXIS.z) * far), 1, `${turn}° bis ${turn + wide}°`);
    }
  }
});

test("FA-E-35: Ein Dreieck um die Achse findet man aus jeder Richtung, ein schmales nur aus seiner", () => {
  const around = finder([at(0, 0.2, 0.5), at(120, 0.2, 0.5), at(240, 0.2, 0.5)]), narrow = finder([at(179.5, 0.2, 0.5), at(180.5, 0.2, 0.5), at(180, 0.3, 0.5)]);
  for (let turn = 1; turn < 360; turn += 5) {
    const [x, y, z] = at(turn, 0.4, 0.5);
    assert.equal(around(x, y, z), 1, `${turn}°`);
    if (Math.abs(turn - 180) > 20) assert.equal(narrow(x, y, z), 0, `${turn}°`);
  }
});
