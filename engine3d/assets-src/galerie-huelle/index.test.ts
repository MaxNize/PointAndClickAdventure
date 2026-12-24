// Die Standardkamera steht hinter der Vorderwand und sieht hindurch. Was dort hängt, muss von draußen unsichtbar sein:
// gerechnet mit der echten Folgekamera, gedreht bis ±18°, in allen Höhen und Abständen, die der Spieler einstellen kann.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3, type BufferGeometry } from "three";
import { LIMITS, turned } from "../../src/features/director/follow.ts";
import { createKit } from "../kit/index.ts";
import { LANE, laneHalf, laneRows } from "./boden.ts";
import { soffitAt } from "./bogen.ts";
import { ARCH, D, MIDDLE, PICTURE } from "./masse.ts";
import { frontWall } from "./vorderwand.ts";
import { collar } from "./bau.ts";
import { against } from "./relief.ts";

/** Standardansicht aus `world3d/galerie/base.json`, dazu Folgen nach links und rechts und Heranrücken nach vorn. */
function* cameras(): Generator<PerspectiveCamera> {
  for (const shift of [-0.6, 0, 0.6]) for (const yaw of [-LIMITS.yaw, -9, 0, 9, LIMITS.yaw]) for (const pitch of [LIMITS.down, 0, 7, LIMITS.up]) for (const zoom of [LIMITS.near, 0.75, 1, LIMITS.far]) {
    const goal = turned({ position: new Vector3(MIDDLE + shift, 2.2, 15.2), target: new Vector3(MIDDLE + shift, 1.6, 5), fov: 40 }, { yaw, pitch, zoom }, new Vector3(MIDDLE + shift, 1.2, 8));
    const camera = new PerspectiveCamera(goal.fov, 16 / 9, 0.1, 60);
    camera.position.copy(goal.position);
    camera.lookAt(goal.target);
    camera.updateMatrixWorld();
    if (camera.position.z > D - 0.3) yield camera;
  }
}

/** Mitten der Dreiecke, die eine der Kameras von vorn und im Bild sieht. */
function visible(g: BufferGeometry, views: readonly PerspectiveCamera[]): string | undefined {
  const [a, b, c, n, middle] = Array.from({ length: 5 }, () => new Vector3()), p = g.attributes.position, index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i)); b.fromBufferAttribute(p, index.getX(i + 1)); c.fromBufferAttribute(p, index.getX(i + 2));
    n.subVectors(b, a).cross(middle.subVectors(c, a)).normalize(); middle.copy(a).add(b).add(c).divideScalar(3);
    for (const v of views) {
      if (a.subVectors(v.position, middle).normalize().dot(n) < 0.005) continue;
      const s = middle.clone().project(v);
      if (Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && s.z < 1) return `${middle.toArray().map((q) => q.toFixed(2)).join(" / ")}, Normale ${n.toArray().map((q) => q.toFixed(2)).join(" ")}, Kamera ${v.position.toArray().map((q) => q.toFixed(2)).join(" / ")}`;
    }
  }
  return undefined;
}

const session = () => createKit("galerie-huelle").kit;

test("FA-E-32: Galerie: Vorderwand ragt bei ±18° nicht ins Bild", () => {
  const { window, ...parts } = frontWall(session()), views = [...cameras()];
  assert.ok(views.length > 50, `${views.length} Kameralagen`);
  const seen = Object.entries({ ...parts, window: [window] }).flatMap(([name, list]) => list.flatMap((g, i) => { const at = visible(g, views); return at ? [`${name} ${i}: ${at}`] : []; }));
  assert.deepEqual(seen, []);
});

test("FA-E-32: Galerie: die Prüfung erkennt einen Körper an der Vorderwand", () => {
  const post = against(session(), "vorn", collar(0.3, 0.12, [[1, 0], [3, 0]]), MIDDLE + 1.5);
  assert.ok(visible(post, [...cameras()]));
});

test("FA-E-32: Galerie: Gurtbogen bleibt über den Kapitellen, sein Scheitel auf 4,03 m", () => {
  assert.equal(soffitAt(MIDDLE), ARCH.soffit);
  for (let x = ARCH.left; x <= ARCH.right; x += 0.1) assert.ok(soffitAt(x) >= ARCH.spring - 1e-9);
});

test("FA-E-32: Galerie: Fluchtlinien zeigen auf die Öffnung des Gemäldes, Felder werden nach hinten kleiner", () => {
  const rows = laneRows(), deep = rows.slice(1).map((z, i) => z - rows[i]);
  assert.ok(Math.abs(rows[0] - LANE.from) < 1e-9 && Math.abs(rows[rows.length - 1] - LANE.to) < 1e-9);
  assert.ok(MIDDLE - laneHalf(LANE.from) > PICTURE.x0 && MIDDLE + laneHalf(LANE.from) < PICTURE.x1);
  assert.ok(deep.every((d, i) => i === 0 || d > deep[i - 1]));
});
