// Das Licht des Saals im Spalt unter dem Blatt, gemalt und nur vom Gang aus zu sehen: tief stehend blickt man unter dem Blatt
// hindurch, von oben sieht man die Kante, die es auf den Boden legt. Es steht fest am
// Rahmen: Geht die Tür auf, liegt es als heller Streifen auf der Schwelle. Den Schein auf dem Boden backt `spalt` im Korridor.
import { BufferAttribute, BufferGeometry } from "three";
import { own } from "../kit/doorway.ts";
import { LEAF } from "./leaf.ts";

const WARM = [255, 206, 138], DIM = [214, 118, 62], EDGE = [128, 62, 44];

export function glow(): BufferGeometry {
  const points: number[] = [], colors: number[] = [], index: number[] = [], z = LEAF.back - 0.003;
  const quad = (x0: number, x1: number, y0: number, y1: number, left: readonly number[], right: readonly number[]) => {
    const k = points.length / 3;
    points.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
    colors.push(...left, 0, ...right, 0, ...right, 0, ...left, 0);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const edge = (x0: number, x1: number) => {
    const k = points.length / 3;
    points.push(x0, 0.0025, 0.043, x1, 0.0025, 0.043, x1, 0.0025, 0.024, x0, 0.0025, 0.024);
    const [a, b] = x0 < 0 ? [EDGE, DIM] : [DIM, EDGE];
    colors.push(...EDGE, 0, ...EDGE, 0, ...b, 0, ...a, 0);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const w = LEAF.x - 0.03, high = LEAF.gap + 0.006;
  quad(-w, 0, 0.004, high, DIM, WARM);
  quad(0, w, 0.004, high, WARM, DIM);
  edge(-w, 0);
  edge(0, w);
  const g = new BufferGeometry(), n = points.length / 3;
  g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
  g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => points[Math.floor(i / 2) * 3 + (i % 2)]), 2));
  g.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  g.setIndex(index);
  return own(g);
}
