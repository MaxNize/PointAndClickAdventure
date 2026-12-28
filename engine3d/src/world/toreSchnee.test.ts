// Schnee an den Toren: Er darf den Blick durchs Rund nicht zustellen, und die Kantenglättung muss dort noch genug ruhiges Bild haben.
import assert from "node:assert/strict";
import test from "node:test";
import { AXIS, EYE, GATE } from "../../assets-src/tore-huelle/plan.ts";
import { createRandom } from "../features/effects/emission.ts";
import { fieldOf, flakeAt, flakeCount, LOOK, type Seed } from "../features/effects/snowField.ts";
import { pixelAt } from "../features/effects/shading.ts";
import { Vector2 } from "three/webgpu";
import { worlds } from "./kapitel1Stage.ts";
import { seedOf } from "./motions.ts";

const world = worlds.get("tore")!, snow = Object.entries(world.emitters).filter(([, e]) => e.effect === "snow");
/** Bildpunkt der Innenauflösung in der Spielvorgabe, 1440p mit Faktor 0,57 */
const PIXEL = pixelAt(world.cameras.standard!.fov, new Vector2(2560, 1440).multiplyScalar(0.57)), FRAME = 1 / 30;

/** Anteile des Runds aus der Standardkamera: was die Flocken decken, und wo ihre Maske liegt, samt dem Bildpunkt Umkreis aus uncovered.ts */
function shares(t: number): { cover: number; mask: number } {
  const gate = GATE.r / EYE[2], disc = Math.PI * gate ** 2;
  let cover = 0, mask = 0;
  for (const [name, emitter] of snow) {
    const field = fieldOf(emitter), random = createRandom(seedOf(name) * 1e6);
    for (let i = flakeCount(field, emitter.rate, 1); i > 0; i--) {
      const seed: Seed = [random(), random(), random(), random()], f = flakeAt(field, seed, t, t - FRAME), far = EYE[2] - f.p[2];
      if (Math.hypot(f.p[0] - AXIS, f.p[1] - GATE.y) / far > gate) continue;
      const r = Math.max(f.size / far, LOOK.least * PIXEL) / 2, wide = r + PIXEL, long = Math.hypot(f.moved[0], f.moved[1]) / far;
      cover += Math.PI * r ** 2 * f.cover * LOOK.cover;
      mask += Math.PI * wide ** 2 + 2 * wide * long;
    }
  }
  return { cover: cover / disc, mask: mask / disc };
}

test("FA-E-60: An den Toren schneit es im Hof und draußen, aus der Standardkamera bleibt der Blick durchs Rund frei", () => {
  assert.equal(snow.length, 2);
  for (const t of [3, 47, 200]) {
    const { cover, mask } = shares(t);
    assert.ok(cover > 0.001 && cover <= 0.02, `Flocken decken ${(cover * 100).toFixed(2)} % des Runds`);
    assert.ok(mask <= 0.15, `Maske auf ${(mask * 100).toFixed(1)} % des Runds`);
  }
});

test("FA-E-60: Durch die Torwand fällt kein Schnee, denn jede Fläche endet vor ihr", () => {
  for (const [name, emitter] of snow) { const { min, max } = fieldOf(emitter); assert.ok(min[2] > 0.56 || max[2] < -GATE.deep, `${name}: z ${min[2]} bis ${max[2]}`); }
});
