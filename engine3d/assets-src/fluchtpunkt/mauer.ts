// Von innen gesehen: Der Rahmen sitzt in der Nische einer alten Gartenmauer mit Eckpfeilern und Efeu, daneben geht sie niedrig weiter.
// Sie verdeckt den Kasten des Saals. Die Abendsonne malt die Schatten der Pappeln darauf.
import { SphereGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import { mix, onto, rgb, shade, type Canvas, type RGB } from "../kit/pinsel.ts";
import { tuft } from "./boden.ts";
import { smooth, sunlight, sunOn, unit } from "./licht.ts";
import { GROUND, OPENING, REAR, WALL } from "./masse.ts";

/** Vorderseite der Mauer, Grund der Nische um die Öffnung, Vorderseite der niedrigen Mauer, Mitte der Pfeiler */
const FACE = -0.15, NICHE = -0.075, LOW = -0.36, PILLAR = -0.45;
const { pillar: PX, middle, edge, low, end } = WALL, IN = PX - 0.3, OUT = PX + 0.3;
/** Mauerkrone: in der Mitte tiefer, zu den Pfeilern geschwungen. `u` läuft von innen gesehen nach rechts, also gegen x. */
const crest = (u: number) => GROUND + middle + (edge - middle) * smooth(0.2, 1, Math.abs(u) / IN);
const lowTop = (u: number) => GROUND + low + 0.035 * Math.sin(u * 1.9) + 0.02 * Math.sin(u * 5.1);
const face = (z: number) => (u: number, y: number): V3 => [-u, y, z];

/** Putz und Stein: im Schatten violett, in der Sonne Terrakotta, unten Moos */
function stone(p: V3, chance: number, n: V3 = [0, 0, -1]): RGB {
  const sun = sunOn(p, n, 0.12), up = p[1] - GROUND, shadow = mix(rgb("#2a1c2c"), rgb("#443043"), chance), lit = mix(rgb("#75432f"), rgb("#b06f45"), chance);
  const c = mix(shadow, lit, sun * (p[2] < LOW + 0.05 && Math.abs(p[0]) > OUT ? 0.6 : 0.78 + 0.2 * smooth(0.5, 4, up)));
  return mix(c, rgb("#2b2a22"), 0.5 * smooth(0.9, 0, up + (chance - 0.5) * 0.7));
}

/** Quader mit fünf bemalten Seiten, `turn` dreht ihn in der Mauerebene */
function block(canvas: Canvas, at: V3, [w, h, t]: V3, turn: number, tone: (p: V3, n: V3) => RGB): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)], put = (a: number, b: number, e: number): V3 => [at[0] + (a * c * w - b * s * h) / 2, at[1] + (a * s * w + b * c * h) / 2, at[2] + (e * t) / 2];
  for (const [n, a, b] of [[[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]] as [V3, V3, V3][]) {
    const corner = (i: number, j: number): V3 => put(n[0] + a[0] * i + b[0] * j, n[1] + a[1] * i + b[1] * j, n[2] + a[2] * i + b[2] * j), world: V3 = [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
    const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)] as const, k = q.map((p) => tone(p, world)) as unknown as readonly [RGB, RGB, RGB, RGB];
    canvas.facet([q[0], q[1], q[2]], [k[0], k[1], k[2]]);
    canvas.facet([q[0], q[2], q[3]], [k[0], k[2], k[3]]);
  }
}

export function wall(canvas: Canvas, random: () => number): void {
  const spread = (by: number) => (random() - 0.5) * 2 * by, mortar = (u: number, y: number) => shade(stone([-u, y, FACE], 0.25), -0.3), steps = [0, 0.1, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1], ys = (from: number, to: (u: number) => number, z: number) => (u: number, t: number): V3 => [-u, from + (to(u) - from) * t, z];
  // Grund: zwei Seiten und das Feld über der Nische, dahinter die Nische selbst
  for (const s of [-1, 1]) {
    const us = [REAR.half, 2.4, 2.9, 3.2, 3.5, 3.75, IN + 0.02].map((v) => s * v);
    canvas.grid(s > 0 ? us : us.reverse(), steps, ys(GROUND - 0.02, crest, FACE), (u, t) => mortar(u, GROUND + (crest(u) - GROUND) * t));
    const inner = [OPENING.half, REAR.half].map((v) => s * v);
    canvas.grid(s > 0 ? inner : inner.reverse(), [GROUND - 0.02, 1, 2, 3.16, REAR.top], face(NICHE), (u, y) => shade(stone([-u, y, NICHE], 0.1), -0.42));
    // Laibung der Nische
    canvas.grid(s > 0 ? [NICHE, FACE] : [FACE, NICHE], [GROUND, 1.8, REAR.top], (z, y) => [-s * REAR.half, y, z], (_, y) => shade(stone([-s * REAR.half, y, FACE], 0.5), s > 0 ? -0.35 : -0.2));
  }
  canvas.grid([-REAR.half, -1, 0, 1, REAR.half], [0, 0.5, 1], ys(REAR.top, crest, FACE), (u, t) => mortar(u, REAR.top + (crest(u) - REAR.top) * t));
  canvas.grid([-OPENING.half, 0, OPENING.half], [OPENING.top, REAR.top], face(NICHE), (u, y) => shade(stone([-u, y, NICHE], 0.1), -0.42));
  // Verputzte Nische: lange, dunkle Züge rings um die Öffnung
  for (let i = 0; i < 90; i++) {
    const up = i % 3 === 0, u = up ? spread(REAR.half - 0.2) : (i % 2 ? 1 : -1) * (OPENING.half + 0.06 + random() * (REAR.half - OPENING.half - 0.12)), y = up ? OPENING.top + 0.06 + random() * (REAR.top - OPENING.top - 0.12) : GROUND + 0.25 + random() * 2.6, p: V3 = [-u, y, NICHE];
    canvas.bristle([0, 0], 0.3 + random() * 0.25, 0.07 + random() * 0.05, spread(0.05), onto(p, [0, 0, -1], up ? [-1, 0, 0] : [0, 1, 0], 0.002 + i * 0.0002), shade(mix(stone(p, random()), rgb("#2a1a20"), 0.52), spread(0.05)), random, { thick: 0.05 });
  }
  canvas.grid([-REAR.half, 0, REAR.half], [NICHE, FACE], (u, z) => [-u, REAR.top, z], (u) => shade(stone([-u, REAR.top, FACE], 0.4), -0.5));
  // Bruchsteine in Lagen, jeder ein breiter Borstenstrich, manche mit einem Licht darauf
  const free = (u: number, y: number, w: number) => Math.abs(u) - w / 2 > REAR.half + 0.02 || y > REAR.top + 0.08;
  let layer = 0;
  const course = (from: number, to: number, y: number, h: number, z: number, ok: (u: number, w: number) => boolean, long = 1) => {
    for (let u = from; u < to; ) {
      const w = Math.min((0.24 + random() * 0.36) * long, to - u), at = u + w / 2;
      u += w;
      if (w < 0.1 || !ok(at, w)) continue;
      const p: V3 = [-at, y, z], chance = random(), c = shade(stone(p, chance), spread(0.09)), lift = 0.004 + (layer++ % 7) * 0.0016;
      canvas.bristle([0, 0], w * 1.12, h * (0.98 + random() * 0.16), spread(0.045), onto(p, unit([spread(0.1), spread(0.1), -1]), [-1, 0, 0], lift + 0.012), c, random, { bands: z === FACE ? 3 : 2, thick: 0.1, round: 0.3 });
      if (chance > 0.5 && z === FACE) canvas.bristle([spread(0.06), h * 0.24], w * (0.45 + random() * 0.3), h * 0.26, spread(0.08), onto(p, [0, 0, -1], [-1, 0, 0], lift + 0.03), mix(c, rgb("#e2a062"), 0.05 + 0.3 * sunlight(p)), random);
    }
  };
  for (let y = GROUND + 0.1; y < GROUND + edge; y += 0.19) course(-IN, IN, y, 0.19, FACE, (u, w) => y < crest(u) - 0.1 && free(u, y, w));
  // Deckplatten auf der Mauerkrone, dem Schwung nach gedreht
  const cap = (p: V3, n: V3): RGB => shade(stone(p, 0.75, n), 0.05);
  for (let i = 0, n = 21; i < n; i++) { const w = (2 * IN) / n, u = -IN + (i + 0.5) * w, slope = (crest(u + 0.05) - crest(u - 0.05)) / 0.1; block(canvas, [-u, crest(u) + 0.045 + spread(0.008), -0.24], [w * Math.hypot(1, slope) * 0.985, 0.11, 0.36], -Math.atan(slope), cap); if (i % 2) canvas.bristle([0, 0], w * 0.8, 0.05, spread(0.06), onto([-u, crest(u) + 0.05, -0.422], [0, 0, -1], [-1, slope, 0], 0.004), shade(cap([-u, crest(u), -0.42], [0, 0, -1]), 0.12), random); }
  for (const s of [-1, 1]) pillar(canvas, random, spread, s);
  for (const s of [-1, 1]) {
    // Niedrige Mauer nach außen, mit Kronsteinen
    const us = [OUT - 0.02, 5.4, 6.6, 8.2, 10, 12, 14.5, 17.5, end].map((v) => s * v), n = 26, w = (end - OUT) / n;
    canvas.grid(s > 0 ? us : us.reverse(), [0, 0.3, 0.7, 1], ys(GROUND - 0.02, lowTop, LOW), (u, t) => shade(stone([-u, GROUND + low * t, LOW], 0.3), -0.3));
    for (let y = GROUND + 0.11; y < GROUND + low - 0.06; y += 0.21) course(...(s > 0 ? [OUT, 11] : [-11, -OUT]) as [number, number], y, 0.21, LOW, () => true);
    // Weiter draußen genügen größere Steine
    for (let y = GROUND + 0.16; y < GROUND + low - 0.06; y += 0.32) course(...(s > 0 ? [11, end] : [-end, -11]) as [number, number], y, 0.32, LOW, () => true, 2.2);
    for (let i = 0; i < n; i++) { const u = s * (OUT + (i + 0.5) * w); block(canvas, [-u, lowTop(u) + 0.045, LOW + 0.13], [w * 0.985, 0.12, 0.34], spread(0.025), cap); }
  }
  canvas.cover = 0;
  ivy(canvas, random, spread);
  // Gras am Mauerfuß, die Schwelle bleibt frei
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, x = s * (1.95 + random() ** 1.4 * 9); tuft(canvas, random, x, (Math.abs(x) > IN - 0.1 ? 0.7 : 0.28) + random() * 0.3, 0.14 + random() * 0.2, 5, 0.25); }
}

function pillar(canvas: Canvas, random: () => number, spread: (by: number) => number, s: number): void {
  const x = -s * PX, tone = (p: V3, n: V3) => shade(stone(p, 0.4, n), -0.16), pale = (p: V3, n: V3) => shade(stone(p, 0.8, n), 0.04), top = GROUND + 4.75;
  block(canvas, [x, (GROUND + top) / 2, PILLAR], [0.56, top - GROUND, 0.56], 0, tone);
  block(canvas, [x, GROUND + 0.17, PILLAR], [0.7, 0.36, 0.68], 0, pale);
  for (const [y, w, h] of [[top + 0.04, 0.66, 0.1], [top + 0.13, 0.76, 0.1], [top + 0.21, 0.6, 0.08]] as const) block(canvas, [x, y, PILLAR], [w, h, w], 0, pale);
  // Quader wechselnd ein- und zweiteilig, vorn und an beiden Seiten
  for (let i = 0, y = GROUND + 0.5; y < top - 0.05; y += 0.27, i++) for (const [n, along, wide] of [[[0, 0, -1], [-1, 0, 0], 2], [[1, 0, 0], [0, 0, -1], 1], [[-1, 0, 0], [0, 0, 1], 1]] as [V3, V3, number][]) for (let k = 0; k < (i % 2 ? 1 : wide); k++) {
    const two = !(i % 2) && wide === 2, off = two ? (k - 0.5) * 0.28 : 0, p: V3 = [x + n[0] * 0.28 + along[0] * off, y, PILLAR + n[2] * 0.28 + along[2] * off], c = shade(stone(p, random(), n), spread(0.08));
    canvas.bristle([0, 0], two ? 0.29 : 0.58, 0.25, spread(0.03), onto(p, n, along, 0.006 + random() * 0.006), c, random, { bands: 3, thick: 0.1, round: 0.2 });
  }
  // Steinkugel: runde Striche, die Sonnenseite glüht
  const at: V3 = [x, WALL.top + GROUND - 0.23, PILLAR], r = 0.23, ball = new SphereGeometry(r * 0.97, 10, 7).translate(...at);
  canvas.body(ball, (p, n) => shade(stone(p, 0.5, n), -0.15));
  for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, a = i * 2.39996, q = Math.sqrt(1 - y * y), n: V3 = [Math.cos(a) * q, y, Math.sin(a) * q], p = n.map((v, k) => at[k]! + v * r) as unknown as V3; canvas.bristle([0, 0], 0.15, 0.05, spread(0.4), onto(p, n, [n[2] + 0.01, 0, -n[0]], 0.004), shade(stone(p, 0.3 + random() * 0.7, n), spread(0.08)), random); }
}

/** Efeu: hängt von den Pfeilern und der Mauerkrone herab und klettert an einer Seite vom Boden hinauf. Blätter sind Tupfer. */
function ivy(canvas: Canvas, random: () => number, spread: (by: number) => number): void {
  type Stem = { u: number; y: number; down: 1 | -1; steps: number; drift: number };
  const stems: Stem[] = [];
  for (let i = 0; i < 11; i++) stems.push({ u: 2.5 + random() * 1.5, y: 0, down: 1, steps: 9 + Math.floor(random() * 20), drift: -0.12 });
  for (let i = 0; i < 7; i++) stems.push({ u: -(3 + random() * 1), y: 0, down: 1, steps: 6 + Math.floor(random() * 11), drift: 0.05 });
  for (let i = 0; i < 6; i++) stems.push({ u: -0.4 + random() * 3, y: 0, down: 1, steps: 2 + Math.floor(random() * 3), drift: 0.1 });
  for (let i = 0; i < 9; i++) stems.push({ u: -(2.6 + random() * 1.35), y: GROUND, down: -1, steps: 6 + Math.floor(random() * 13), drift: 0.05 });
  for (let i = 0; i < 9; i++) stems.push({ u: (i % 3 ? 1 : -1) * (5 + random() * 6.5), y: 0, down: 1, steps: 4 + Math.floor(random() * 6), drift: 0.2 });
  let n = 0;
  for (const { u: from, y: start, down, steps, drift } of stems) {
    const base = Math.abs(from) > OUT ? LOW : FACE, y0 = start || (Math.abs(from) > OUT ? lowTop(from) : crest(from)) + 0.1;
    let at: V2 = [from, y0];
    for (let k = 0; k < steps; k++) {
      const thin = 1 - k / steps;
      at = [at[0] + drift * 0.13 + spread(0.055), at[1] - down * (0.1 + random() * 0.05)];
      for (let j = 0; j < 2 + Math.round(3 * thin); j++) {
        const u = at[0] + spread(0.05 + 0.13 * thin), y = at[1] + spread(0.08);
        if ((Math.abs(u) < REAR.half + 0.06 && y < REAR.top + 0.1) || y < GROUND + 0.02) continue;
        const over = y > (Math.abs(u) > OUT ? lowTop(u) : crest(u)) - 0.04 ? 0.26 : 0, p: V3 = [-u, y, base - 0.03 - over - random() * (0.05 + 0.06 * thin)], sun = sunlight(p), side = spread(0.7), bright = random();
        const c = mix(mix(rgb("#17161a"), rgb("#33322a"), bright), mix(rgb("#5b4d2a"), rgb("#c59a52"), bright ** 2), sun * (0.35 + 0.5 * bright));
        canvas.dab([0, 0], 0.085 + random() * 0.06, 0.032 + random() * 0.014, 0, onto(p, unit([side, 0.35 + spread(0.4), -1]), [spread(0.9), -1, -0.2], 0.0002 * (n++ % 40)), c);
      }
    }
  }
}
