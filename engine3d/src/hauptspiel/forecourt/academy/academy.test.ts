// Haut der Akademie ohne Grafik: Das Muster liegt überall in echten Metern, und seine Kacheln schließen ohne Naht.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { WALL } from "../shapes.ts";
import { dice } from "../soil/fields.ts";
import { finish } from "../../../world/steps.ts";
import { courseMap, cuts, TILE } from "./courses.ts";
import { school } from "./index.ts";
import { block, pipe } from "./kit.ts";
import { LAYER, SLIM, STEP, STONE } from "./skin.ts";

test("FA-E-40: Quader, Schiefer und Blech sind an jedem Bauteil der Akademie gleich groß", () => {
  const { position, look } = finish(school()).attributes, p = [0, 1, 2].map(() => new Vector3()), a = new Vector3(), b = new Vector3(), found = new Set<number>();
  let all = 0, wrong = 0;
  for (let i = 0; i < position!.count; i += 3) {
    const kind = Math.round((look!.getX(i) - WALL) / STEP);
    if (kind < 0 || kind > LAYER.fels) continue;
    p.forEach((v, k) => v.fromBufferAttribute(position!, i + k));
    const area = a.subVectors(p[1]!, p[0]!).cross(b.subVectors(p[2]!, p[0]!)).length() / 2, [u, v] = [0, 1, 2].reduce<[number[], number[]]>((o, k) => [[...o[0], look!.getZ(i + k)], [...o[1], look!.getW(i + k)]], [[], []]);
    const laid = Math.abs((u![1]! - u![0]!) * (v![2]! - v![0]!) - (u![2]! - u![0]!) * (v![1]! - v![0]!)) / 2;
    found.add(kind); all += area;
    if (laid < area * 0.4 || laid > area * 2.5) wrong += area;
  }
  assert.deepEqual([...found].sort(), [0, 1, 2, 3, 4]);
  assert.ok(wrong / all < 0.05, `${((100 * wrong) / all).toFixed(1)} % der Fläche verzerrt`);
});

test("FA-E-40: Nur die schmalen Seiten von Mauern sind als schmal gekennzeichnet, nie ein Rohr oder die Front", () => {
  const slim = (g: ReturnType<typeof block>) => { const { look, normal } = g.attributes; return Array.from({ length: look!.count }, (_, i) => ({ side: Math.abs(normal!.getX(i)) > 0.7, slim: (look!.getX(i) - WALL) / STEP % 1 > SLIM / 2 })); };
  const pier = slim(block([1, 14, 1.8], [0, 0, 0], STONE.gothic)), hall = slim(block([12, 14, 14], [0, 0, 0], STONE.gothic)), tube = slim(pipe([[0, 0, 0], [0, 5, 0.1], [0, 9, 0]], 0.9, STONE.copper));
  assert.ok(pier.some((c) => c.slim) && pier.every((c) => c.slim === c.side), "Pfeiler: genau die Seiten");
  assert.ok([...hall, ...tube].every((c) => !c.slim), "Halle und Rohr: keine");
});

test("FA-E-40: Eine Reihe Steine füllt die Kachel genau", () => {
  for (const seed of [1, 2, 3]) {
    const starts = cuts(0.5, 1.5, dice(seed)), wide = starts.map((from, i) => (starts[i + 1] ?? TILE) - from);
    assert.equal(starts[0], 0);
    assert.ok(wide.every((w) => w > 0.35 && w <= 1.5), wide.map((w) => w.toFixed(2)).join(", "));
  }
});

test("FA-E-40: Die Musterkarte schließt an allen Rändern so glatt an wie in der Mitte", () => {
  const { data, width: n } = finish(courseMap()).image as { data: Uint8Array; width: number };
  for (const [name, layer] of Object.entries(LAYER)) {
    const tone = (i: number, j: number) => data[(layer * n * n + (j % n) * n + (i % n)) * 4 + 2]!, step = (at: number, along: boolean) => { let sum = 0; for (let k = 0; k < n; k++) sum += Math.abs(along ? tone(at, k) - tone(at + 1, k) : tone(k, at) - tone(k, at + 1)); return sum / n; };
    for (const along of [true, false]) { const inside = Math.max(...Array.from({ length: n - 1 }, (_, i) => step(i, along))); assert.ok(step(n - 1, along) <= inside * 1.2, `${name}: Sprung am Rand ${step(n - 1, along).toFixed(1)}, innen höchstens ${inside.toFixed(1)}`); }
  }
});
