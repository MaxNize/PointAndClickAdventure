// Schnee an den Toren: Er darf den Blick durchs Rund nicht zustellen, und die Kantenglättung muss dort noch genug ruhiges Bild haben.
import assert from "node:assert/strict";
import test from "node:test";
import { createKit } from "../../assets-src/kit/index.ts";
import { AXIS, EYE, GATE, GUTTER } from "../../assets-src/tore-huelle/plan.ts";
import { WEDGE } from "../../assets-src/tore-rad/roll.ts";
import { FALL, falling } from "../../assets-src/tore-schnee/fall.ts";
import { capAt } from "../../assets-src/tore-schnee/roof.ts";
import { BOLLARD, DRIFTS, heightOf, LANE, MIRROR } from "../../assets-src/tore-schnee/heights.ts";
import { createRandom } from "../features/effects/emission.ts";
import { fieldOf, flakeAt, flakeCount, LOOK, type Seed } from "../features/effects/snowField.ts";
import { pixelAt } from "../features/effects/shading.ts";
import { Vector2 } from "three/webgpu";
import { roomOf, worlds } from "./kapitel1Stage.ts";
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
  assert.equal(Object.keys(world.emitters).length, 2, "neben dem Schnee schwebt nichts im Hof");
  for (const t of [3, 47, 200]) {
    const { cover, mask } = shares(t);
    assert.ok(cover > 0.001 && cover <= 0.02, `Flocken decken ${(cover * 100).toFixed(2)} % des Runds`);
    assert.ok(mask <= 0.15, `Maske auf ${(mask * 100).toFixed(1)} % des Runds`);
  }
});

test("FA-E-60: Durch die Torwand fällt kein Schnee, denn jede Fläche endet vor ihr", () => {
  for (const [name, emitter] of snow) { const { min, max } = fieldOf(emitter); assert.ok(min[2] > 0.56 || max[2] < -GATE.deep, `${name}: z ${min[2]} bis ${max[2]}`); }
});

/** Stellen einer Wehe, an denen Schnee über dem Boden liegt */
function covered(one: (typeof DRIFTS)[number], step = 0.05): [number, number, number][] {
  const { kit } = createKit("tore-schnee"), [x0, x1, z0, z1] = one.area, out: [number, number, number][] = [];
  for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) { const y = heightOf(one, x, z, kit.noise); if (y > 0) out.push([x, z, y]); }
  return out;
}
const inside = (x: number, z: number, poly: readonly (readonly [number, number])[]): boolean => poly.reduce((hit, a, i) => { const b = poly[(i + 1) % poly.length]!; return a[1] > z !== b[1] > z && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !hit : hit; }, false);

test("FA-E-40: Jede Wehe an den Toren ist ein Netz von höchstens 2,5 m und lässt Gasse, Rinne und Spiegel frei", () => {
  for (const one of DRIFTS) {
    const spots = covered(one), xs = spots.map(([x]) => x), zs = spots.map(([, z]) => z), high = Math.max(...spots.map(([, , y]) => y));
    assert.ok(high > 0.12 && high < 0.5, `${one.name}: ${high.toFixed(2)} m hoch`);
    for (const list of [xs, zs]) assert.ok(Math.max(...list) - Math.min(...list) <= 2.5, `${one.name}: ${(Math.max(...list) - Math.min(...list)).toFixed(2)} m lang`);
    for (const [x, z] of spots) {
      assert.ok(!inside(x, z, LANE), `${one.name} liegt auf der Gasse: ${x.toFixed(2)}, ${z.toFixed(2)}`);
      assert.ok(z > GUTTER.front || x > 9.5, `${one.name} liegt in der Rinne: ${x.toFixed(2)}, ${z.toFixed(2)}`);
      assert.ok(x < MIRROR[0] || x > MIRROR[1] || z < MIRROR[2] || z > MIRROR[3], `${one.name} verdeckt den Spiegel: ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
});

test("FA-E-40: Die gefegte Gasse ist die Lauffläche des Raums, und die Haube sitzt auf dem Prellstein", () => {
  const { walkable } = roomOf("tore"), stone = world.assets.find((a) => a.id === "tore-poller")!;
  assert.deepEqual(LANE.map((p) => p.map((v) => Math.round(v * 200))), walkable.outer);
  assert.deepEqual(stone.at, [BOLLARD.x * 200, BOLLARD.z * 200]);
});

test("FA-E-40: Die Haube auf der Luke ist ungleich dick und hängt überall über die Traufe", () => {
  const { kit } = createKit("tore-schnee"), all = Array.from({ length: 33 }, (_, i) => capAt((i / 16 - 1) * 0.8, kit.noise)), thick = all.map((c) => c.thick), over = all.map((c) => c.over);
  assert.ok(Math.max(...thick) / Math.min(...thick) > 1.3 && Math.min(...thick) > 0.04, `${Math.min(...thick).toFixed(3)} bis ${Math.max(...thick).toFixed(3)} m dick`);
  assert.ok(Math.min(...over) > 0.015 && Math.max(...over) < 0.13, `hängt ${Math.min(...over).toFixed(3)} bis ${Math.max(...over).toFixed(3)} m über`);
});

test("FA-E-40: Der Schnee auf dem Rad löst sich erst beim Ruck und liegt am Ende unter dem Boden", () => {
  const tracks = falling().tracks.filter((t) => t.name.endsWith(".position"));
  assert.equal(tracks.length, FALL.pads + FALL.dust);
  for (const { name, times, values } of tracks) {
    const start = values[1]!, moved = times[Array.from(times).findIndex((_, i) => values[i * 3 + 1]! < start - 0.02)]!;
    assert.ok(moved > WEDGE - 0.1 && moved < 2.2, `${name} fällt bei ${moved.toFixed(2)} s`);
    assert.ok(values.at(-2)! < -0.2, `${name} endet bei y ${values.at(-2)!.toFixed(2)}`);
  }
  // Eine Wolke ist über einen Meter hoch: Ohne Größe null hingen ihre obersten Körner bei offenem Tor in der Luft.
  for (const { name, values } of falling().tracks.filter((t) => /^staub-\d+\.scale$/.test(t.name))) assert.ok(values.at(-1)! < 0.01, `${name} endet bei ${values.at(-1)}`);
});
