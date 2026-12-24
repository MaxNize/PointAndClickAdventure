// Stadt im Abendlicht hinter dem Fenster: vier Bänder von Häusern, jedes Haus in eigener Tiefe, damit sich beim Drehen
// alles gegeneinander verschiebt. Unbeleuchtet (`bild`), Dunst und Gegenlicht sind gemalt. Koordinaten wie im Fenster:
// x = 0 Fenstermitte, z = 0 Wand. Der Himmel läuft als Schale herum und weicht rechts der Rotunde aus.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";

type Tone = [number, number, number];
const rgb = (hex: number): Tone => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const mix = (a: Tone, b: Tone, t: number): Tone => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t))) as Tone;

/** Sammelt gemalte Vielecke. `bild` liest RGB der Vertexfarbe als sichtbare Farbe, A = 0: keine Umgebungsverdeckung. */
function painter() {
  const points: number[] = [], colors: number[] = [], index: number[] = [];
  return {
    get count() { return index.length / 3; },
    poly(corners: V3[], paint: Tone | ((p: V3, i: number) => Tone)) {
      const k = points.length / 3;
      corners.forEach((p, i) => { points.push(...p); colors.push(...(typeof paint === "function" ? paint(p, i) : paint).map(Math.round), 0); });
      for (let i = 1; i < corners.length - 1; i++) index.push(k, k + i, k + i + 1);
    },
    done(): BufferGeometry {
      const g = new BufferGeometry(), n = points.length / 3;
      g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
      g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
      g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => points[Math.floor(i / 2) * 3 + (i % 2)]), 2));
      g.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
      g.setIndex(index);
      g.userData.painted = true;
      return g;
    },
  };
}
type Painter = ReturnType<typeof painter>;

export const SUN = { x: 0.62, y: 3.2, z: -11.9, r: 0.36 } as const;
const HAZE = rgb(0xf0a868), RIM = rgb(0xffd08c), LIT = rgb(0xffdc94);
/** Bänder von fern nach nah: Tiefe, Streuung, x-Bereich, Traufhöhe, Farbe. Fern ist fast Himmel, nah fast Schattenriss. */
export const BANDS = [
  { z: -10.4, spread: 0.5, from: -11, to: 5.6, low: 2.5, high: 3.0, wide: [0.55, 1.2], color: 0xd48a5c, haze: 0.62, rim: 0.012, windows: 0 },
  { z: -7.9, spread: 0.6, from: -9.5, to: 5.2, low: 2.2, high: 2.78, wide: [0.6, 1.15], color: 0xa85c44, haze: 0.45, rim: 0.016, windows: 0.3 },
  { z: -5.6, spread: 0.5, from: -7, to: 4.9, low: 1.95, high: 2.5, wide: [0.7, 1.3], color: 0x7c4038, haze: 0.28, rim: 0.016, windows: 0.4 },
  { z: -3.6, spread: 0.3, from: -5, to: 4.6, low: 1.6, high: 2.2, wide: [0.8, 1.4], color: 0x4e2a2e, haze: 0.12, rim: 0.014, windows: 0.25 },
] as const;
const BASE = -1.5;

/** Ein Haus: Wand, Dach mit Sonnenkante, Schornstein, Fenster. Zur Straße hin löst es sich im Dunst auf. */
function house(p: Painter, random: () => number, x: number, w: number, eaves: number, z: number, band: (typeof BANDS)[number]) {
  const body = mix(rgb(band.color), rgb(random() < 0.5 ? 0x3a2030 : 0xc87850), random() * 0.16), fog = (y: number) => mix(body, HAZE, Math.max(0, (eaves + 0.1 - y) / 2.6) * band.haze * 1.5), at = (px: number, y: number, dz = 0): V3 => [px, y, z + dz], kind = random(), ridge = eaves + w * (0.26 + random() * 0.2);
  p.poly([at(x, BASE), at(x + w, BASE), at(x + w, eaves), at(x, eaves)], ([, y]) => fog(y));
  const roof = mix(body, rgb(0x2e1a24), 0.22), edge = (a: V2, b: V2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [(-(b[1] - a[1]) / l) * band.rim, ((b[0] - a[0]) / l) * band.rim], c = mix(body, RIM, 0.75); p.poly([at(a[0] - n[0], a[1] - n[1], 0.012), at(b[0] - n[0], b[1] - n[1], 0.012), at(b[0], b[1], 0.012), at(a[0], a[1], 0.012)], c); };
  const sun = SUN.x > x + w / 2 ? 1 : 0;
  if (kind < 0.5) { // Giebel zur Straße
    p.poly([at(x - 0.03, eaves), at(x + w + 0.03, eaves), at(x + w / 2, ridge)], roof);
    if (sun) edge([x + w / 2, ridge], [x + w + 0.03, eaves]); else edge([x - 0.03, eaves], [x + w / 2, ridge]);
  } else if (kind < 0.82) { // Traufe zur Straße, Dachfläche nach hinten geneigt
    p.poly([at(x - 0.03, eaves), at(x + w + 0.03, eaves), at(x + w - 0.1, ridge - 0.06), at(x + 0.1, ridge - 0.06)], roof);
    edge([x + 0.1, ridge - 0.06], [x + w - 0.1, ridge - 0.06]);
  } else { // Flachdach mit Aufbau
    const a = x + w * (0.2 + random() * 0.3);
    p.poly([at(a, eaves), at(a + w * 0.3, eaves), at(a + w * 0.3, eaves + 0.16), at(a, eaves + 0.16)], roof);
    edge([a, eaves + 0.16], [a + w * 0.3, eaves + 0.16]);
    edge([x, eaves], [x + w, eaves]);
  }
  if (random() < 0.6) {
    const c = x + w * (0.2 + random() * 0.5), s = 0.05 + random() * 0.03, top = ridge + 0.05 + random() * 0.12;
    p.poly([at(c, eaves, 0.006), at(c + s, eaves, 0.006), at(c + s, top, 0.006), at(c, top, 0.006)], roof);
    edge([c, top], [c + s, top]);
  }
  for (let wy = eaves - 0.16; wy > eaves - 0.75; wy -= 0.21) for (let wx = x + 0.12; wx < x + w - 0.16; wx += 0.17) if (random() < band.windows) {
    const lit = random() < 0.42, c = lit ? mix(LIT, HAZE, random() * 0.4) : mix(fog(wy), rgb(0x241420), 0.3);
    p.poly([at(wx, wy, 0.01), at(wx + 0.06, wy, 0.01), at(wx + 0.06, wy + 0.1, 0.01), at(wx, wy + 0.1, 0.01)], c);
  }
}

export const TOWER = { x: -0.6, z: -7, half: 0.2, top: 3.5, tip: 4.06, face: 3.22 } as const;
/** Uhrturm als Körper mit vier Seiten, die Sonnenseite heller: Beim Drehen sieht man um die Ecke. */
function tower(p: Painter) {
  const { x, z, half: h, top, tip } = TOWER, dark = rgb(0x7c4038), bright = rgb(0xb8684a), low = (c: Tone) => ([, y]: V3) => mix(c, HAZE, (2.9 - y) / 2.4);
  const prism = (a: number, y0: number, y1: number, front: Tone, side: Tone) => {
    p.poly([[x - a, y0, z + a], [x + a, y0, z + a], [x + a, y1, z + a], [x - a, y1, z + a]], low(front));
    p.poly([[x + a, y0, z + a], [x + a, y0, z - a], [x + a, y1, z - a], [x + a, y1, z + a]], low(side));
    p.poly([[x - a, y0, z - a], [x - a, y0, z + a], [x - a, y1, z + a], [x - a, y1, z - a]], low(mix(front, rgb(0x2e1a24), 0.25)));
  };
  prism(h, BASE, top, dark, bright);
  for (const y of [2.86, top]) prism(h + 0.035, y, y + 0.05, mix(dark, bright, 0.5), RIM);
  const s = h + 0.05, y = top + 0.05, c: V3[] = [[x - s, y, z + s], [x + s, y, z + s], [x + s, y, z - s], [x - s, y, z - s]], peak: V3 = [x, tip, z];
  p.poly([c[0], c[1], peak], mix(dark, rgb(0x2e1a24), 0.35)); p.poly([c[1], c[2], peak], mix(bright, RIM, 0.35)); p.poly([c[3], c[0], peak], mix(dark, rgb(0x2e1a24), 0.6));
  p.poly([[x, tip, z + 0.004], [x - 0.006, tip, z + 0.004], [x + s - 0.016, y, z + s + 0.004], [x + s, y, z + s + 0.004]], RIM);
  // Wetterfahne und Schalllöcher
  p.poly([[x - 0.006, tip - 0.03, z], [x + 0.006, tip - 0.03, z], [x + 0.006, tip + 0.2, z], [x - 0.006, tip + 0.2, z]], dark);
  p.poly([[x - 0.09, tip + 0.13, z], [x + 0.05, tip + 0.11, z], [x + 0.05, tip + 0.17, z]], dark);
  for (const o of [-0.09, 0.03]) p.poly([[x + o, 2.58, z + h + 0.006], [x + o + 0.06, 2.58, z + h + 0.006], [x + o + 0.06, 2.76, z + h + 0.006], [x + o + 0.03, 2.8, z + h + 0.006], [x + o, 2.76, z + h + 0.006]], rgb(0x3a2030));
}

/** Zifferblatt als Zahnrad (dreht) und Zeiger (stehen auf zehn vor sieben). Um den Ursprung gebaut. */
export function clockFace(): { wheel: BufferGeometry; hands: BufferGeometry } {
  const w = painter(), h = painter(), teeth = 12, r = 0.135, gold = rgb(0xffe2a6), polar = (a: number, d: number, z = 0): V3 => [Math.cos(a) * d, Math.sin(a) * d, z];
  for (let i = 0; i < teeth; i++) {
    const a = (i * 2 * Math.PI) / teeth, s = Math.PI / teeth;
    w.poly([polar(a - s, r * 0.72), polar(a - s, r * 0.9), polar(a + s, r * 0.9), polar(a + s, r * 0.72)], gold);
    w.poly([polar(a - s * 0.5, r * 0.89), polar(a - s * 0.36, r * 1.1), polar(a + s * 0.36, r * 1.1), polar(a + s * 0.5, r * 0.89)], gold);
  }
  h.poly(Array.from({ length: 14 }, (_, i) => polar((i * 2 * Math.PI) / 14, r * 0.74, -0.003)), rgb(0xd88e58));
  for (const [turn, long, wide] of [[-300, 0.62, 0.011], [-205, 0.42, 0.015]]) { const a = ((turn + 90) * Math.PI) / 180, n: V2 = [-Math.sin(a) * wide, Math.cos(a) * wide], t: V2 = [Math.cos(a) * r * long, Math.sin(a) * r * long]; h.poly([[-n[0], -n[1], 0.004], [t[0] - n[0] * 0.4, t[1] - n[1] * 0.4, 0.004], [t[0] + n[0] * 0.4, t[1] + n[1] * 0.4, 0.004], [n[0], n[1], 0.004]], rgb(0x3a2030)); }
  return { wheel: w.done(), hands: h.done() };
}

export const STACK = { x: 1.2, z: -5.05, top: 3.02 } as const;
/** Fabrikschlot, schlank und nach oben verjüngt, mit Sonnenkante. */
function stack(p: Painter) {
  const { x, z, top } = STACK, dark = rgb(0x6a3632);
  p.poly([[x - 0.1, BASE, z], [x + 0.1, BASE, z], [x + 0.062, top, z], [x - 0.062, top, z]], ([, y]) => mix(dark, HAZE, ((2.5 - y) / 3) * 0.4));
  p.poly([[x - 0.09, top - 0.09, z + 0.01], [x + 0.09, top - 0.09, z + 0.01], [x + 0.08, top + 0.03, z + 0.01], [x - 0.08, top + 0.03, z + 0.01]], mix(dark, rgb(0x2e1a24), 0.2));
  p.poly([[x - 0.09, 1.4, z + 0.012], [x - 0.074, 1.4, z + 0.012], [x - 0.046, top - 0.09, z + 0.012], [x - 0.062, top - 0.09, z + 0.012]], mix(dark, RIM, 0.6));
}

export function city(kit: Kit): BufferGeometry {
  const p = painter();
  BANDS.forEach((band, i) => {
    const random = kit.rng(`stadt-${i}`);
    for (let x: number = band.from; x < band.to;) {
      const w = band.wide[0] + random() * (band.wide[1] - band.wide[0]), z = band.z + (random() - 0.5) * band.spread * 2, eaves = band.low + random() ** 1.4 * (band.high - band.low);
      // Vor Turm, Schlot und Sonne bleiben die Dächer niedrig
      const open = Math.abs(x + w / 2 - SUN.x * (1 - band.z / -24)) < 0.6 || Math.abs(x + w / 2 - TOWER.x) < 0.5;
      house(p, random, x, w, open ? Math.min(eaves, band.low + (band.high - band.low) * 0.3) : eaves, z, band);
      x += w * (0.9 + random() * 0.06);
    }
    if (i === 1) tower(p);
    if (i === 2) stack(p);
  });
  return p.done();
}

/** Rauchfahne: innen heller, am Rand Himmel. Ursprung = Mündung des Schlots, damit sie sich darum wiegen kann. */
export function smoke(): BufferGeometry {
  const p = painter(), way: V3[] = [[0, 0, 0], [0.03, 0.16, 0], [-0.03, 0.36, 0], [0.06, 0.62, 0], [0.2, 0.86, 0], [0.24, 1.14, 0], [0.46, 1.42, 0], [0.8, 1.62, 0]], path = new CatmullRomCurve3(way.map((v) => new Vector3(...v))), n = 22, low = rgb(0xf7ad6e), high = rgb(0xf6b87b), cloud = rgb(0xfff0d4);
  const rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = path.getPoint(t), d = path.getTangent(t), w = (0.045 + 0.24 * t ** 1.1) * (1 + 0.24 * Math.sin(t * 19)) * Math.min(1, (1 - t) * 3.4) ** 0.6; return { t, c, side: [-d.y * w, d.x * w] as V2 }; });
  // Am Rand und oben genau die Farbe des Himmels an dieser Stelle, dort löst sich die Fahne auf
  const shade = (t: number, k: number) => mix(mix(low, high, t * 1.4), cloud, (1 - Math.abs(k) ** 1.3) * 0.9 * (1 - t) ** 1.1 * Math.min(1, t * 9 + 0.35)), ks = [-1, -0.45, 0.35, 1];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const q = ([r, k]: [number, number]): V3 => [rows[r].c.x + rows[r].side[0] * k, rows[r].c.y + rows[r].side[1] * k, k === 1 || k === -1 ? 0 : 0.001], c: [number, number][] = [[i, ks[j]], [i + 1, ks[j]], [i + 1, ks[j + 1]], [i, ks[j + 1]]]; p.poly(c.map(q), (_, m) => shade(rows[c[m][0]].t, c[m][1])); }
  return p.done();
}

/** Grundlinie des Himmels, von links nach rechts. Rechts bleibt sie vor der Rotunde (Mitte 11,2 / 1,5, Radius 6,4). */
export const SKY = { path: [[-13.8, -0.6], [-12.8, -6.5], [-8, -11], [-2, -12.3], [2.6, -12.3], [5.6, -11.2], [6.3, -7], [5, -1]] as V2[], low: -2.5, high: 13 };
/** Himmelsschale. Tönung: unten Glut, nach oben hell, um die Sonne am hellsten. */
export function sky(kit: Kit): { shell: BufferGeometry; sun: BufferGeometry } {
  const line = new CatmullRomCurve3(SKY.path.map(([x, z]) => new Vector3(x, 0, z)), false, "centripetal").getSpacedPoints(30), heights = [SKY.low, 1.5, 2.3, 2.8, 3.3, 3.9, 4.6, 5.6, 7.5, SKY.high], points: number[] = [], index: number[] = [], n = heights.length;
  for (const c of line) for (const y of heights) points.push(c.x, y, c.z);
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const shell = finish({ points, index }, { crease: 60 });
  kit.paint(shell, { tone: -0.75 });
  kit.paint(shell, { tone: 0.45, where: ([, y]) => (y - 2.6) / 3.6 });
  kit.paint(shell, { tone: 1, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - SUN.x, y - SUN.y) / 1.9) });
  const { x, y, z, r } = SUN, disc = kit.paint(finish({ points: [x, y, z, ...Array.from({ length: 28 }, (_, i) => [x + Math.cos((i * Math.PI) / 14) * r, y + Math.sin((i * Math.PI) / 14) * r, z]).flat()], index: Array.from({ length: 28 }, (_, i) => [0, i + 1, ((i + 1) % 28) + 1]).flat() }), { tone: 1 });
  for (const g of [shell, disc]) g.userData.painted = true;
  return { shell, sun: disc };
}
