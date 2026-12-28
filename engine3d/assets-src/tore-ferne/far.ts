// Was man durch das Tor sieht: Wintermorgen über dem Tal, der Stein silbern im ersten Licht, um ihn der Ring aus Bogengängen. Das Licht kommt
// von rechts: So trägt der Stein dieselbe Sichel wie das Tor, wenn es aufgeht. Alles ist gemalt (`bild`), in Schichten hintereinander.
// Umrisse stehen in den Maßen von `plan.ts` ab der Mitte des Tors.
import { IcosahedronGeometry, Vector3 } from "three";
import { clamp, mix, Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { AXIS, GATE, onto, RING, STONE, TERRACE } from "../tore-huelle/plan.ts";

const SUN = new Vector3(0.6, 0.46, 0.65).normalize();
const LIT = rgb(0xf6faff), MID = rgb(0x8f9cc4), SHADE = rgb(0x39365f), AIR = rgb(0xb4c6e6), SNOW = rgb(0xc4d3f0), BLUE = rgb(0x7484b8), HOLLOW = rgb(0x46447a);
const ramp = (stops: readonly (readonly [number, number])[], v: number): Tone => { const i = Math.max(1, stops.findIndex(([at]) => at >= v)), [a, b] = [stops[(v > stops.at(-1)![0] ? stops.length - 1 : i) - 1]!, stops[v > stops.at(-1)![0] ? stops.length - 1 : i]!]; return mix(rgb(a[1]), rgb(b[1]), (v - a[0]) / (b[0] - a[0])); };
/** Himmel, von unten: Dunst, perlgraues Licht über dem Tal, darüber Stahlblau */
const SKY = [[-1, 0xa4b6dc], [0.5, 0xb4c6e8], [1.6, 0x91a8d6], [3.4, 0x6c86c0], [6, 0x5470ae], [14, 0x3f5896], [26, 0x2e427a]] as const;
const sunlit = (light: number): Tone => (light < 0.45 ? mix(SHADE, MID, light / 0.45) : mix(MID, LIT, (light - 0.45) / 0.5));

/** Fläche aus lauter Feldern, damit der Verlauf weich bleibt */
function sheet(p: Painting, [u0, u1]: V2, [v0, v1]: V2, [n, m]: V2, z: number, paint: (u: number, v: number) => Tone, top?: (u: number) => number) {
  const at = (i: number, k: number): V2 => { const u = u0 + ((u1 - u0) * i) / n, high = top ? top(u) : v1; return [u, v0 + ((high - v0) * k) / m]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) quad(p, [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], z, paint);
}
/** Vieleck gegen den Uhrzeigersinn, jede Ecke mit eigener Farbe */
function quad(p: Painting, corners: readonly V2[], z: number, paint: Tone | ((u: number, v: number) => Tone)) {
  let i = 0;
  p.poly(corners.map((c) => onto(c, z)), typeof paint === "function" ? () => paint(...corners[i++]!) : paint);
}

type Plane = { n: Vector3; d: number };
/** Ebenen rund um die Kugel, unregelmäßig verteilt: Halbmesser zwischen `low` und `high` */
const planes = (roll: () => number, count: number, low: number, high: number): Plane[] => Array.from({ length: count }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / count, t = i * 2.39996 + roll() * 1.6, r = Math.sqrt(1 - y * y);
  return { n: new Vector3(Math.cos(t) * r, y + (roll() - 0.5) * 0.3, Math.sin(t) * r).normalize(), d: STONE * (low + (high - low) * roll()) };
});
/** Welche Ebene die Kugel in Richtung `d` abschlägt, und wie weit außen */
const cut = (list: readonly Plane[], d: Vector3) => {
  const near = list.flatMap((q) => { const along = d.dot(q.n); return along > 0.2 ? [{ far: q.d / along, n: q.n }] : []; }), far = near.reduce((least, q) => Math.min(least, q.far), Infinity), n = new Vector3();
  // Dicht am Grat zählen beide Ebenen, sonst liefe er im Zickzack über das Netz.
  for (const q of near) if (q.far < far + 0.05) n.addScaledVector(q.n, Math.exp((far - q.far) / 0.012));
  return { far: Math.min(far, STONE), n: n.normalize() };
};
/** Der Stein: von Ebenen aus einer Kugel geschlagen, große Bruchflächen mit scharfen Graten und darin kleinere. */
function boulder(kit: Kit, p: Painting) {
  const roll = kit.rng("stein"), big = planes(roll, 120, 0.915, 0.99), small = planes(roll, 900, 0.95, 0.99);
  const g = new IcosahedronGeometry(1, 58), at = g.getAttribute("position"), mid = new Vector3();
  const tone = (d: Vector3): Tone => {
    const grain = kit.noise(d.x * 9, d.y * 9, d.z * 9, 3) - 0.5, light = clamp(0.02 + 0.8 * cut(big, d).n.dot(SUN) + 0.2 * cut(small, d).n.dot(SUN) + 0.14 * grain);
    // Unten steht er im Dunst des Tals, am Rand liegt Luft davor.
    return mix(sunlit(light), AIR, 0.03 + 0.16 * clamp(0.2 - d.y) + 0.08 * (1 - clamp(d.z)) ** 2);
  };
  for (let i = 0; i < at.count; i += 3) {
    const corners = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, i + k));
    mid.copy(corners[0]!).add(corners[1]!).add(corners[2]!).normalize();
    // Was hinter der Brüstung des Rings verschwindet, braucht keine Dreiecke.
    const u = mid.x * STONE, v = mid.y * STONE;
    if (mid.z < -0.12 || v < -RING.b * Math.sqrt(1 - (u / RING.a) ** 2) - 0.4) continue;
    const paints = corners.map(tone); let k = 0;
    p.poly(corners.map((d) => { const { far } = cut(big, d); return onto([d.x * far, d.y * far], -28.6 + d.z * 1.6); }), () => paints[k++]!);
  }
}

/** Feld der Fassade zwischen zwei Pfeilern: `x` von 0 bis 1 quer, `h` in Metern unter der Krone */
type Bay = (x: number, h: number) => V2;
const ARCHES = [[0.15, 0.45], [0.6, 0.98], [1.13, RING.tall]] as const;
/** Drei Bögen übereinander, jeder aus sieben Ecken. Ist die Krone gebrochen, fehlt der oberste. */
function arches(p: Painting, on: Bay, z: number, dark: Tone, broken: number) {
  for (const [top, foot] of broken > 0.08 ? ARCHES.slice(1) : ARCHES) quad(p, [on(0.24, foot), on(0.76, foot), on(0.76, top + 0.09), on(0.66, top + 0.03), on(0.5, top), on(0.34, top + 0.03), on(0.24, top + 0.09)], z + 0.03, dark);
}

/** Eine Hälfte des Rings. `near`: die Außenseite vor dem Stein. Sonst die Innenseite dahinter, man sieht sie links und rechts von ihm. */
function arcade(kit: Kit, p: Painting, near: boolean, z: number) {
  const N = 46, { a, b, tall } = RING, { side, airy, deep } = near ? { side: -1, airy: 0.12, deep: 0.12 } : { side: 1, airy: 0.26, deep: 0.35 }, rim = (t: number, s = 1): V2 => [-a * s * Math.cos(t), side * b * s * Math.sin(t)];
  for (let i = 0; i < N; i++) {
    const [t0, t1] = [(i * Math.PI) / N, ((i + 1) * Math.PI) / N], [l, r] = [rim(t0), rim(t1)], tm = (t0 + t1) / 2, broken = near ? 0 : 0.28 * Math.max(0, kit.noise(i * 0.31, 2, 5, 8) - 0.45);
    // Außen steht die rechte Seite im Licht, innen die linke.
    const face = new Vector3(side * Math.cos(tm), 0, Math.sin(tm)), wall = mix(sunlit(clamp(0.16 + 0.95 * face.dot(SUN))), AIR, airy);
    const on: Bay = (x, h) => [l[0] + (r[0] - l[0]) * x, l[1] + (r[1] - l[1]) * x - h], row = (h0: number, h1: number, paint: Tone) => quad(p, [on(0, h1), on(1, h1), on(1, h0), on(0, h0)], z, paint);
    row(broken, tall, wall);
    arches(p, on, z, mix(HOLLOW, wall, deep), broken);
    for (const h of [0.52, 1.05]) row(h - 0.012, h + 0.018, mix(wall, LIT, 0.35));
    // Krone des Rings: ihre Oberseite fängt das Licht
    if (near) quad(p, [l, r, rim(t1, 0.955), rim(t0, 0.955)], z + 0.02, mix(LIT, AIR, 0.25));
  }
}

export function distance(kit: Kit) {
  const p = new Painting(), hill = (seed: number, base: number, high: number, scale: number) => (u: number) => base + high * kit.noise(u * scale, seed, 1, 4);
  // Nach links weiter: Dorthin schaut die Kamera, wenn beide zum Gefährt gehen.
  sheet(p, [-68, 46], [-16, 34], [30, 60], -31.4, (_, v) => ramp(SKY, v));
  const back = hill(3, 0.25, 1.5, 0.32), front = hill(8, 0.05, 0.75, 0.55);
  sheet(p, [-66, 40], [-1.2, 2], [265, 4], -30.9, (u, v) => mix(ramp(SKY, v), mix(SNOW, BLUE, 0.35 + 0.5 * kit.noise(u * 1.9, v * 1.4, 7, 3)), 0.28 + 0.3 * clamp(v / 1.6)), back);
  sheet(p, [-66, 40], [-1.2, 1], [265, 3], -30.5, (u, v) => mix(ramp(SKY, v), mix(SNOW, BLUE, 0.8), 0.42 + 0.2 * kit.noise(u, v, 2, 3)), front);
  // Tal unter Schnee, vorn heller. Die Straße läuft von der Terrasse auf den Ring zu.
  sheet(p, [-66, 40], [-9, 0.12], [106, 26], -30.2, (u, v) => mix(mix(BLUE, SNOW, clamp(0.35 - v * 0.16 + 0.55 * (kit.noise(u * 0.45, v * 1.7, 4, 4) - 0.4))), AIR, clamp(0.5 + v * 0.2)));
  arcade(kit, p, false, -30);
  boulder(kit, p);
  // Schatten am Fuß des Rings, nach rechts hinten geworfen
  const foot = (i: number, s: number): V2 => { const t = (i * Math.PI) / 40; return [-RING.a * s * Math.cos(t) + 0.25 * (s - 1) * 10, -RING.tall - RING.b * s * Math.sin(t)]; };
  for (let i = 0; i < 40; i++) quad(p, [foot(i, 1.07), foot(i + 1, 1.07), foot(i + 1, 0.98), foot(i, 0.98)], -26.7, mix(BLUE, HOLLOW, 0.35));
  arcade(kit, p, true, -26.6);
  const road = (v: number): V2 => { const t = (-2.5 - v) / 2, wide = 0.07 + 0.34 * clamp(t) ** 1.6; return [0.62 * Math.sin(clamp(t) * 4.4) * (1 - 0.5 * clamp(t)), wide]; };
  for (let i = 0; i < 22; i++) { const [v0, v1] = [-4.5 + (2 * i) / 22, -4.5 + (2 * (i + 1)) / 22], [c0, w0] = road(v0), [c1, w1] = road(v1); quad(p, [[c0 - w0, v0], [c0 + w0, v0], [c1 + w1, v1], [c1 - w1, v1]], -26.4, mix(rgb(0x7482b0), AIR, 0.25)); }
  return p.done();
}

/** Boden vor dem Tor: festgetretener Schnee, zur Kante hin heller */
export function terrace(kit: Kit) {
  const p = new Painting(), N = 30, M = 22, at = (i: number, k: number): V3 => [AXIS - 15 + i, -0.03, TERRACE + ((-GATE.deep - TERRACE) * k) / M];
  const paint = ([x, , z]: V3): Tone => { const trod = Math.exp(-(((x - AXIS) / 1.1) ** 2)), far = clamp((z + 1.2) / (TERRACE + 1.2)); return mix(mix(mix(BLUE, SNOW, 0.25 + 0.6 * far), rgb(0x7382b4), 0.4 * trod), rgb(0x4b5488), 0.3 * (1 - far) + 0.18 * kit.noise(x * 1.3, z * 1.3, 3, 4)); };
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) p.poly([at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k)], paint);
  return p.done();
}
