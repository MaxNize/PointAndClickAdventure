// Licht am Platz: am Tag kühler Himmel und ein kleiner warmer Schein, in der Nacht ein einziger Fleck Mondlicht in Bogenform.
import assert from "node:assert/strict";
import test from "node:test";
import { HOLE } from "../../assets-src/platz-mondbogen/index.ts";
import { BREATH, HEARTHS, MOON, POSTS, RAIL, RING_Z, GATEKEEPER, STONE, SUN } from "../../assets-src/platz-huelle/plan.ts";
import { roomOf, worlds } from "./kapitel1Stage.ts";

type P = readonly [number, number, number];
type Lamp = { color: string; layer?: string; position?: P; target?: P; seat?: string; angle?: number };
const world = worlds.get("platz")!, lamps = world.lights as unknown as Record<string, Lamp>, U = 200;
/** Wer nur bei Nachtlicht hier steht */
const atNight = roomOf("platz").characters!.filter((c) => (c.visibleIf as { flag?: string } | undefined)?.flag === "k1.s2.nacht"), spot = atNight[0]!, man: P = [spot.x / U, 0, spot.y / U];

/** Fällt der Mond durch den Bogen auf diese Stelle? */
function moonlit([x, y, z]: P): boolean {
  const [lx, ly, lz] = lamps.mond!.position!, t = (MOON.bow[2] - lz) / (z - lz), a = lx + (x - lx) * t - MOON.bow[0], b = ly + (y - ly) * t - MOON.bow[1];
  if (t >= 1 || t <= 0) return false;
  return HOLE.reduce((inside, [u, v], i) => { const [p, q] = HOLE.at(i - 1)!; return v > b !== q > b && a < ((p - u) * (b - v)) / (q - v) + u ? !inside : inside; }, false);
}

test("FA-E-41: Das Nachtlicht auf dem Platz trifft die Figur im Mondfleck ganz, und sonst keine Figur und keine Wache", () => {
  assert.equal(atNight.length, 1);
  assert.deepEqual(lamps.mond!.position, MOON.lamp);
  assert.deepEqual(lamps.mond!.target, MOON.target);
  for (let a = 0; a < 2 * Math.PI; a += 0.4) for (const [y, r] of [[0, 0.24], [0.9, 0.26], [1.4, 0.24], [1.75, 0.12]] as const) { const p: P = [man[0] + Math.cos(a) * r, y, man[2] + Math.sin(a) * r]; assert.ok(moonlit(p), p.map((v) => v.toFixed(2)).join(", ")); }
  const others: P[] = [...roomOf("platz").characters!.filter((c) => c !== spot && !JSON.stringify(c.visibleIf ?? "").includes("k1.s2.nacht")).map((c): P => [c.x / U, 0, c.y / U]), ...POSTS.map((p) => p.guard), ...HEARTHS, GATEKEEPER];
  assert.deepEqual(others.filter((p) => moonlit(p) || moonlit([p[0], p[1] + 1.5, p[2]])), []);
});

test("FA-E-41: Der Schatten der Figur im Mondfleck endet zwischen ihren Füßen und der Brüstung", () => {
  const [lx, ly, lz] = MOON.lamp, tall = 1.78, tip = man[2] - (tall * (lz - man[2])) / (ly - tall), aside = (tall * (man[0] - lx)) / (ly - tall);
  assert.ok(tip > RAIL.z - 0.2 && tip < man[2] - 2, `endet bei z ${tip.toFixed(2)}, die Brüstung beginnt bei ${RAIL.z}`);
  // Er fällt schräg zur Seite. Genau hinter der Figur sähe ihn die Kamera nicht.
  assert.ok(Math.abs(aside) > 1.2, `${aside.toFixed(2)} m zur Seite`);
});

test("FA-E-41: Die Kamera steht bei Nachtlicht auf dem Platz nie im Mondstrahl", () => {
  const path = (JSON.parse(JSON.stringify(world.scenes!["platz-nacht"]!.shots)) as { path: { position: P }[] }[])[0]!.path, [a, b] = [path[0]!.position, path.at(-1)!.position];
  for (let k = 0; k <= 1; k += 0.05) { const p = a.map((v, i) => v + (b[i]! - v) * k) as unknown as P; assert.ok(!moonlit(p), p.map((v) => v.toFixed(1)).join(", ")); }
});

test("FA-E-34: Warm leuchten nur Glut und Feuer, Tag und Nacht sind kühl und schließen sich aus", () => {
  const warm = (hex: string) => parseInt(hex.slice(1, 3), 16) > parseInt(hex.slice(5, 7), 16);
  for (const [id, { color, layer }] of Object.entries(lamps)) assert.equal(warm(color), /^(glut|feuer|schein)/.test(id) && !layer, id);
  const signals = world.signals as unknown as Record<string, { when: unknown; drives: { light?: string; node?: string }[] }>, { taglicht, nachtlicht } = signals;
  assert.deepEqual(taglicht!.when, { not: nachtlicht!.when });
  // Der Stein und seine Glut hängen an keiner Tageszeit.
  assert.ok([...taglicht!.drives, ...nachtlicht!.drives].every((d) => !/glut|stein/.test(`${d.light} ${d.node}`)));
});

/** Bis zu dieser Höhe liegt die Mauer im Rücken der Klasse ganz im Schatten des Steins, noch unter dem weichen Rand (`shine` in platz-ring/daylight.ts). */
function shadowTop(): number {
  const { at, half } = STONE, hits = (y: number) => {
    const p = [MOON.target[0], y, RING_Z].map((v, i) => (v - at[i]!) / half[i]!), d = SUN.map((v, i) => v / half[i]!), dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);
    return dot(p, p) - dot(p, d) ** 2 / dot(d, d) <= 0.985 ** 2;
  };
  let y = 0;
  while (hits(y) && y < 40) y += 0.05;
  return y;
}
test("FA-E-41: Beim Gebet liegt hinter jeder Atemwolke im Bild der dunkle Teil der Mauer", () => {
  const top = shadowTop(), seen = new Set<string>(), shots = (JSON.parse(JSON.stringify(world.scenes!.gebet!.shots)) as { path: { position: P; target: P; fov: number }[] }[]).slice(0, 3).flatMap((s) => s.path);
  assert.ok(top > 6 && top < 10, `Der Schatten endet bei ${top.toFixed(1)} m`);
  for (const { position: eye, target, fov } of shots) for (const [who, mouth] of Object.entries(BREATH)) {
    const way = mouth.map((v, i) => v - eye[i]!), ahead = target.map((v, i) => v - eye[i]!), turn = Math.atan2(way[0]!, way[2]!) - Math.atan2(ahead[0]!, ahead[2]!);
    if (way[2]! <= 0 || Math.abs(Math.tan(turn)) > Math.tan((fov * Math.PI) / 360) * (16 / 9)) continue;
    seen.add(who);
    // Eine Wolke steigt rund 40 cm auf, bevor sie vergeht.
    const behind = eye[1] + ((way[1]! + 0.4) * (RING_Z - eye[2])) / way[2]!;
    assert.ok(behind < top - 0.5, `${who}: Mauer in ${behind.toFixed(1)} m Höhe`);
  }
  assert.deepEqual([...seen].sort(), Object.keys(BREATH).sort());
});
