// Netz des Steins: Risse mit klaren Rändern und ohne Löcher, Maschen ohne Sprung.
import assert from "node:assert/strict";
import test from "node:test";
import { createKit } from "../kit/index.ts";
import { cracks, CUT, profile } from "./cracks.ts";
import { contour, type Dot } from "./cut.ts";
import { refine } from "./facets.ts";
import { bend } from "./stone.ts";

const LEVELS = [CUT.chip, CUT.rim, CUT.foot, CUT.core];
const made = createKit("platz-stein"), kit = (made as unknown as { kit?: typeof made }).kit ?? made;
const { lines, near } = cracks(kit as never, (kit as unknown as { rng(seed: string): () => number }).rng("incendium-nah"));

test("FA-E-40: Am Riss liegt jedes Dreieck ganz in Fels, Kante, Wand oder Glut, und das Netz behält dabei Fläche und Kanten", () => {
  const box: Dot[] = [[-9, 2], [-5, 2], [-5, 6], [-9, 6]], { points, triangles } = refine(box, (x, y) => near(x, y).mesh), values = points.map(([x, y]) => near(x, y).n), cut = contour(points, values, triangles, LEVELS);
  const zones = new Set<number>(), edges = new Map<string, number>();
  let area = 0;
  for (let i = 0; i < cut.length; i += 3) {
    const t = cut.slice(i, i + 3), n = t.map((k) => values[k]!), [a, b, c] = t.map((k) => points[k]!) as [Dot, Dot, Dot];
    area += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    for (const level of LEVELS) assert.ok(!(Math.min(...n) < level - 1e-9 && Math.max(...n) > level + 1e-9), `Dreieck ${i / 3} liegt über der Grenze ${level}`);
    zones.add(LEVELS.filter((level) => n[0]! + n[1]! + n[2]! < 3 * level).length);
    t.forEach((p, k) => { const q = t[(k + 1) % 3]!, key = p < q ? `${p} ${q}` : `${q} ${p}`; edges.set(key, (edges.get(key) ?? 0) + 1); });
  }
  assert.deepEqual([...zones].sort(), [0, 1, 2, 3, 4]);
  assert.ok(Math.abs(area - 16) < 1e-6, `Fläche ${area}`);
  // Eine Kante mit nur einem Dreieck liegt außen, sonst wäre dort ein Loch.
  const inside = (key: string) => key.split(" ").every((k) => { const [x, y] = points[Number(k)]!; return x > -9 && x < -5 && y > 2 && y < 6; });
  assert.deepEqual([...edges].filter(([key, many]) => many > 2 || (many === 1 && inside(key))), []);
});

test("FA-E-40: Die Risse sind Spalten: Die Glut liegt tiefer als jede Kante, breite Risse sind tiefer als schmale", () => {
  assert.equal(profile(CUT.chip, 1), 0);
  for (const w of [0.1, 0.4, 1.1]) for (const n of [0, 0.3, CUT.foot]) assert.ok(profile(n, w) > profile(CUT.rim, w) + 0.3, `${n} bei ${w}`);
  assert.ok(profile(0, 1) > 2 * profile(0, 0.2));
});

test("FA-E-40: Die Maschenweite wächst stetig, sonst teilt sich das Netz ohne Ende, und jeder Riss dünnt am Ende aus", () => {
  for (let i = 0; i < 4000; i++) { const x = -22 + (i % 80) * 0.6, y = -3 + Math.floor(i / 80) * 0.65, step = Math.abs(near(x, y).mesh - near(x + 0.1, y).mesh); assert.ok(step < 0.12, `${x}, ${y}: ${step}`); }
  for (const points of lines) assert.ok(points.at(-1)!.w < 0.2 * Math.max(...points.map((p) => p.w)));
});

test("FA-E-40: Grate laufen in Knicken, aber die Risse bleiben, wo sie sind, und keine Fläche klappt um", () => {
  const move = bend(kit as never, near), e = 0.05;
  let most = 0;
  for (let x = -20; x < 24; x += 0.7) for (let y = -2; y < 28; y += 0.7) {
    const [u, v] = move(x, y), [ux, vx] = move(x + e, y), [uy, vy] = move(x, y + e), turn = ((ux - u) * (vy - v) - (uy - u) * (vx - v)) / e ** 2;
    most = Math.max(most, Math.hypot(u - x, v - y));
    assert.ok(turn > 0.1, `${x.toFixed(1)}, ${y.toFixed(1)}: klappt um (${turn.toFixed(2)})`);
  }
  assert.ok(most > 0.25 && most < 0.7, `höchstens ${most.toFixed(2)} m`);
  for (const line of lines) for (const { x, y } of line as readonly { x: number; y: number }[]) assert.deepEqual(move(x, y), [x, y]);
});
