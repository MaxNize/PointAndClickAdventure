// Schnee an den Toren: Er darf den Blick durchs Rund nicht zustellen, und die Kantenglättung muss dort noch genug ruhiges Bild haben.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createKit } from "../../assets-src/kit/index.ts";
import { AXIS, crownAt, CROWN, EYE, GATE, GUTTER, PUDDLES, YARD } from "../../assets-src/tore-huelle/plan.ts";
import { WEDGE } from "../../assets-src/tore-rad/roll.ts";
import { FALL, falling } from "../../assets-src/tore-schnee/fall.ts";
import { coverAt, PRINTS, TROD } from "../../assets-src/tore-schnee/cover.ts";
import { capAt } from "../../assets-src/tore-schnee/roof.ts";
import { BOLLARD, DRIFTS, heightOf, LANE } from "../../assets-src/tore-schnee/heights.ts";
import { createRandom } from "../features/effects/emission.ts";
import { fieldOf, flakeAt, flakeCount, LOOK, type Seed } from "../features/effects/snowField.ts";
import { pixelAt } from "../features/effects/shading.ts";
import { Vector2 } from "three/webgpu";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { roomOf, worlds } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";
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

test("FA-E-40: Jede Wehe an den Toren ist ein Netz von höchstens 2,5 m und lässt Gasse und Rinne frei", () => {
  for (const one of DRIFTS) {
    const spots = covered(one), xs = spots.map(([x]) => x), zs = spots.map(([, z]) => z), high = Math.max(...spots.map(([, , y]) => y));
    assert.ok(high > 0.12 && high < 0.66, `${one.name}: ${high.toFixed(2)} m hoch`);
    for (const list of [xs, zs]) assert.ok(Math.max(...list) - Math.min(...list) <= 2.5, `${one.name}: ${(Math.max(...list) - Math.min(...list)).toFixed(2)} m lang`);
    for (const [x, z] of spots) {
      assert.ok(!inside(x, z, LANE), `${one.name} liegt auf der Gasse: ${x.toFixed(2)}, ${z.toFixed(2)}`);
      assert.ok(z > GUTTER.front || x > 9.5, `${one.name} liegt in der Rinne: ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
});

test("FA-E-40: Die Schneedecke an den Toren ist in der Gasse festgetreten, an den Mauern geschlossen und lässt die Rinne frei", () => {
  const { kit } = createKit("tore-schnee"), high = (x: number, z: number) => coverAt(x, z, kit.noise), lane: number[] = [];
  for (let x = 0.1; x < YARD.w; x += 0.1) for (let z = GUTTER.front + 0.02; z < 9; z += 0.1) if (inside(x, z, LANE)) lane.push(high(x, z));
  assert.ok(Math.max(...lane) <= TROD, `Füße versinken: ${Math.max(...lane).toFixed(3)} m`);
  const bare = lane.filter((y) => y < -0.004).length / lane.length;
  assert.ok(bare > 0.3 && bare < 0.85, `Steine liegen auf ${(bare * 100).toFixed(0)} % der Gasse frei`);
  for (const x of [0.4, 13.6]) for (let z = 1.2; z < 9; z += 0.4) assert.ok(high(x, z) > 0.02, `Loch an der Mauer: ${x}, ${z.toFixed(1)}`);
  for (let x = 0; x < YARD.w; x += 0.25) assert.ok(high(x, GUTTER.front) < -0.03, `Schnee über der Rinne bei x ${x}`);
  for (const [x, z] of PUDDLES) assert.ok(high(x, z) < -0.02, `Schnee auf der Pfütze bei ${x}, ${z}`);
  assert.ok(PRINTS.length > 60);
});

test("FA-E-40: Über der ganzen Mauer an den Toren steht Himmel, und der Boden spiegelt nicht", () => {
  assert.equal(world.floor, undefined, "ein Hof hat keinen polierten Boden");
  const { fov, target } = world.cameras.standard!, top = Math.atan2(target[1] - EYE[1], EYE[2] - target[2]) + (fov * Math.PI) / 360, edge = EYE[1] + EYE[2] * Math.tan(top), whole = edge - EYE[1] + EYE[2] * Math.tan((fov * Math.PI) / 180 - top);
  const sky = (x: number) => (edge - crownAt(x) - CROWN.cap) / whole;
  assert.ok(sky(1) > 0.18 && sky(11) > 0.18, `neben dem Tor ${(sky(1) * 100).toFixed(0)} % der Bildhöhe`);
  assert.ok(sky(AXIS) > 0.08, `über dem Tor ${(sky(AXIS) * 100).toFixed(0)} %`);
});

test("FA-E-40: Die festgetretene Gasse ist die Lauffläche des Raums, und die Haube sitzt auf dem Prellstein", () => {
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

/** Welche der genannten Knoten in diesem Kapitel bei diesen Flags zu sehen sind */
const WHITE = ["schnee", "dach-schnee", "rad-reif", "laternen-eis", "eisblumen", "eisblumen-schein", "luken-eis", "glocken-eis", "inschrift-reif", "laibung-reif"].map((n) => `part:${n}`), VIEWS = ["part:ferne", "part:laibung"], NIGHT = "part:daemmerung";
function shownIn(chapter: 1 | 2, ...now: string[]): string[] {
  const flags = [1, 2].filter((n) => n <= chapter).map((n) => `kapitel${n}.begonnen`).concat(now), { worlds: rooms, content } = loadGame(GAMES[`kapitel${chapter}`]), drives = createRoomDrives(rooms.get("tore")!, content.rooms.get("tore")!.def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  drives.update(0);
  return [...WHITE, ...VIEWS, NIGHT].filter((n) => drives.shown.get(n)! > 0);
}

test("FA-E-55: In Kapitel 1 liegt an den Toren Schnee, bis zum Öffnen steht der Nachthimmel darüber", () => {
  for (const now of ["zeit.s1w19", "zeit.s1w20", "zeit.s1w20-morgen"]) assert.deepEqual(shownIn(1, now), [...WHITE, ...VIEWS, NIGHT], now);
  assert.deepEqual(shownIn(1, "tore.offen"), [...WHITE, ...VIEWS]);
});

test("FA-E-55: Im Frühsommer von Kapitel 2 sind die Tore ohne Schnee, Eis und Nachthimmel, auch bei geschlossenem Tor", () => {
  for (const gate of [[], ["k2.w19.tor-offen"], ["tore.offen"], ["tore.fort"]]) assert.deepEqual(shownIn(2, "zeit.s4w19", ...gate), VIEWS, gate.join());
});

test("FA-E-55: Was an den Toren weiß ist, liegt unter einem geschalteten Teil, Ferne und Laibung haben eine gelbe Fassung", () => {
  const report = (id: string) => JSON.parse(fs.readFileSync(new URL(`../../assets-out/${id}.report.json`, import.meta.url), "utf8")) as { nodes: string[]; palettes?: Record<string, string[]> };
  const assets = world.assets.filter((a) => a.id.startsWith("tore-")).map((a) => report(a.id)), nodes = new Set(assets.flatMap((a) => a.nodes)), palettes = Object.assign({}, ...assets.map((a) => a.palettes));
  for (const n of [...WHITE, ...VIEWS]) assert.ok(nodes.has(n), n);
  for (const n of VIEWS) assert.deepEqual(palettes[n], ["albedo", "citrinitas", "nigredo"], n);
});
