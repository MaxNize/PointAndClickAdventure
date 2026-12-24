// Hülle der Rotunde: Von außen darf nichts vor dem Raum schweben, Öffnungen sind frei, sonst ist sie dicht.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { Mesh, type Object3D } from "three";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import columns from "../saeulen/index.ts";
import hull from "./index.ts";
import greyPoints from "../../src/features/effects/greyPoints.json" with { type: "json" };
import { at, DOOR, DOORS, GATE, LANDING, SHOW } from "./plan.ts";

type Triangle = { a: V3; u: V3; v: V3; n: V3; solid: boolean; fade: boolean };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const triangles: Triangle[] = [];

function collect(root: Object3D): Triangle[] {
  const out: Triangle[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), p = g.attributes.position, index = g.index!, point = (i: number): V3 => [p.getX(index.getX(i)), p.getY(index.getX(i)), p.getZ(index.getX(i))];
    for (let i = 0; i < index.count; i += 3) { const a = point(i), u = sub(point(i + 1), a), v = sub(point(i + 2), a); out.push({ a, u, v, n: cross(u, v), solid: !String((o.material as { name: string }).name).includes("himmel"), fade: o.userData.fade === true }); }
  });
  return out;
}

/** Trifft der Strahl eine Fläche zwischen 0 und `far`? `side`: 1 nur Vorderseiten, −1 nur Rückseiten, 0 beide. */
function hits(list: Triangle[], from: V3, way: V3, far: number, side: -1 | 0 | 1): V3 | undefined {
  for (const { a, u, v, n } of list) {
    const facing = -dot(n, way);
    // Im bloßen Streifblick ist eine Fuge schmaler als ein Bildpunkt
    if (Math.abs(facing) < 1e-12 || (side && facing * side < 0.15 * Math.hypot(...n))) continue;
    const s = sub(from, a), t = dot(s, n) / facing;
    if (t <= 1e-4 || t >= far) continue;
    const q = cross(s, way), b = dot(v, q) / facing, c = -dot(u, q) / facing;
    if (b >= 0 && c >= 0 && b + c <= 1) return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
  }
  return undefined;
}
const unit = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };

before(async () => { for (const asset of [hull, columns]) triangles.push(...collect(await asset.build(createKit(asset.id).kit))); });

test("FA-E-32: foyer-huelle: keine Vorderseite schwebt zwischen Kamera und Raum", () => {
  // Alles, was vorn am Rundbau sitzt und in den Bildausschnitt reichen kann
  const front = triangles.filter(({ a, u, v, fade }) => !fade && [a, [a[0] + u[0], a[1] + u[1], a[2] + u[2]], [a[0] + v[0], a[1] + v[1], a[2] + v[2]]].every(([x, y, z]) => Math.hypot(x - 6, z - 6) > 5.2 && z > 7.2 && y > 0.05));
  const target: V3 = [6, 2.35, 0], tangent = Math.tan((20 * Math.PI) / 180), found = new Set<string>();
  for (const turn of [-20, -10, 0, 10, 20]) for (const lift of [-4, 0, 7, 14]) for (const zoom of [0.85, 1, 1.08]) {
    const [a, e, d] = [(turn * Math.PI) / 180, (lift * Math.PI) / 180, 13.5 * zoom], back: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], eye: V3 = [target[0] + back[0] * d, target[1] + back[1] * d, target[2] + back[2] * d];
    if (Math.hypot(eye[0] - 6, eye[2] - 6) < 6) continue;
    const right = unit(cross([0, 1, 0], back)), up = cross(back, right);
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= 26; i++) {
      const [sx, sy] = [(i / 13 - 1) * tangent * (16 / 9), (j / 7 - 1) * tangent], way = unit([right[0] * sx + up[0] * sy - back[0], right[1] * sx + up[1] * sy - back[1], right[2] * sx + up[2] * sy - back[2]]);
      // Nur die erste Hälfte des Wegs durch den Rundbau, danach ist es die Wand gegenüber
      const [ox, oz, k] = [eye[0] - 6, eye[2] - 6, way[0] ** 2 + way[2] ** 2], half = ox * way[0] + oz * way[2], root = half * half - k * (ox * ox + oz * oz - 36), hit = root > 0 ? hits(front, eye, way, -half / k, 1) : undefined;
      if (hit) found.add(hit.map((v) => v.toFixed(1)).join(" "));
    }
  }
  assert.deepEqual([...found].slice(0, 12), [], `${found.size} Treffer`);
});

test("FA-E-32: foyer-huelle: Türen, Tor und Opaion sind offen, die Wand daneben ist dicht", () => {
  const solid = triangles.filter((t) => t.solid), look = (deg: number, side: number, y: number) => { const from = at(deg, 3, y), to = at(deg, 7, y), s = at(deg + 90, side, 0); return hits(solid, [from[0] + s[0] - 6, y, from[2] + s[2] - 6], unit(sub(to, from)), 3.6, 0); };
  for (const deg of DOORS) for (const [x, y] of [[0, 1], [-DOOR.half + 0.02, 0.03], [DOOR.half - 0.02, DOOR.height - 0.02]] as const) assert.equal(look(deg, x, y), undefined, `Tür ${deg}`);
  for (const [x, y] of [[0, 2.8], [-GATE.half + 0.02, 1], [GATE.half - 0.02, 1]] as const) assert.equal(look(0, x, y), undefined, "Tor");
  assert.equal(hits(solid, [6, 2, 6], [0, 1, 0], 12, 0), undefined, "Opaion");
  for (const [deg, x, y] of [[0, 1.42, 1], [-62, 0.7, 1], [32, -0.7, 2], [10, 0, 4.4], [100, 0, 2], [180, 0, 2], [180, 1.2, LANDING + 1]] as const) assert.ok(look(deg, x, y), `dicht bei ${deg}`);
});

test("FA-E-32: foyer-huelle: kein Sonnenstrahl kommt durch Wand oder Kuppel", () => {
  const solid = triangles.filter((t) => t.solid);
  // Von außen auf Fugen: zwischen Gesims und Kuppel, neben Rippen, zwischen den Quadern
  for (const deg of [-170, -100, -75, -48, -18, 21, 48, 79, 101, 146]) for (const y of [0.42, 3.14, 4.95, 5.43, 5.79, 7.57, 8.9, 9.7]) {
    const out = at(deg + 0.3, 14, y + 1.5), inside: V3 = [6, Math.max(1, y - 2), 6];
    assert.ok(hits(solid, out, unit(sub(inside, out)), 12, 0), `offen bei ${deg}°, ${y} m`);
  }
});

test("FA-E-32: foyer-huelle: Feuerwerk startet an den Ersatzpunkten der Effekte", () => {
  const wanted = Object.entries(greyPoints.foyer as unknown as Record<string, { at: V3; to?: V3 }>).filter(([name]) => /^emit:(feuerwerk|wunderkerze)/.test(name));
  assert.deepEqual(SHOW.map(([name, spot, up]) => [`emit:${name}`, spot, up]).sort(), wanted.map(([name, p]) => [name, p.at, p.to ?? [0, 1, 0]]).sort());
});
