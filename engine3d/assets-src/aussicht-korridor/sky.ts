// Himmel hinter den vier Fenstern, je Fassung eine Bahn mit langen Wolkenbänken. Im Prolog hängen sie schwarzviolett über der Glut
// der Sonne und glühen von unten, später Nacht mit Mond und Sternen. In Kapitel 1 kühles Silber, in Kapitel 2 Schwefelgelb.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bend, clamp, HORIZON, type Hour, heightAt, isDay, mix, MOON, type Painting, rgb, scaleAt, seen, SKY, SUN, SUN_AT, type Tone } from "./brush.ts";

/** Meter über dem Horizont → Farbe */
const STOPS: Record<Hour, readonly (readonly [number, number])[]> = {
  tag: [[-20, 0xffdc9c], [0, 0xffd08a], [1.2, 0xf8ac66], [3.2, 0xe07c52], [5.6, 0xb8554c], [8.4, 0x8a4450], [12.5, 0x5c3454], [18, 0x3c2c56], [34, 0x1e2048]],
  glut: [[-20, 0x842418], [0, 0xd6401e], [0.6, 0xb82e20], [1.6, 0x7c202c], [3, 0x4a1640], [5, 0x2c1444], [8.5, 0x1b103a], [14, 0x130b26], [34, 0x0a0716]],
  abend: [[-20, 0x3c2c7c], [0, 0x402e7e], [0.9, 0x342c82], [2.6, 0x262474], [6, 0x1b1b5c], [12, 0x111344], [34, 0x0a0c26]],
  silber: [[-20, 0xf7fafc], [0, 0xf4f8fc], [1.2, 0xe9f0f6], [3.2, 0xd6e1ea], [5.6, 0xc1cfdd], [8.4, 0xafbfcf], [12.5, 0x9eafc2], [18, 0x98a8bb], [34, 0x8f9fb2]],
  silbernacht: [[-20, 0x7484a8], [0, 0x6e7fa6], [1.4, 0x566892], [3.6, 0x3e4f7c], [7.5, 0x2a3862], [13, 0x1b264a], [34, 0x101830]],
  schwefel: [[-20, 0xfff0c6], [0, 0xffe8b2], [1.2, 0xfcdb96], [3.2, 0xf2c67c], [5.6, 0xe0b06e], [8.4, 0xc89c68], [12.5, 0xaa8c62], [18, 0x928068], [34, 0x78706e]],
  schwefelnacht: [[-20, 0xa8925e], [0, 0xa08a5c], [1.4, 0x82705a], [3.6, 0x5f5558], [7.5, 0x413e52], [13, 0x2a2a40], [34, 0x191a2c]],
  kupfer: [[-20, 0xffb87c], [0, 0xffaa6c], [1.2, 0xf28450], [3.2, 0xd45e3a], [5.6, 0xa84532], [8.4, 0x7e3630], [12.5, 0x5a2c2c], [18, 0x402426], [34, 0x2c1e20]],
  kupfernacht: [[-20, 0x94503a], [0, 0x8a4a38], [1.4, 0x683830], [3.6, 0x482a25], [7.5, 0x32211d], [13, 0x211815], [34, 0x151010]],
};
/** `cloud`, `lit`: Wolke und ihr beschienener Rand. `glow`: Schein um Sonne oder Mond, `wide` je kleiner desto weiter. `cover`: Deckung, `from`: ab hier wird aus dem Muster Wolke, `hard`: Kante, `gleam`: Anteil des Rands, `rim`: seine Schärfe */
type Look = { cloud: number; lit: number; glow: number; wide: number; strong: number; cover: number; from: number; hard: number; gleam: number; rim: number };
const SOFT = { cover: 0.72, from: 0.47, hard: 3.4, gleam: 0.8, rim: 4 } as const;
const LOOK: Record<Hour, Look> = {
  tag: { cloud: 0x7c3a48, lit: 0xffc888, glow: 0xfff0c0, wide: 0.36, strong: 0.85, ...SOFT },
  glut: { cloud: 0x1a0a28, lit: 0xf04a22, glow: 0xe8441e, wide: 0.55, strong: 0.88, cover: 0.95, from: 0.39, hard: 6.5, gleam: 0.95, rim: 6.5 },
  abend: { cloud: 0x0c0a1c, lit: 0x7f7cc8, glow: 0xa8a6ea, wide: 0.6, strong: 0.5, ...SOFT, cover: 0.85 },
  silber: { cloud: 0xa7b7c8, lit: 0xf3f7fb, glow: 0xfbfdfe, wide: 0.36, strong: 0.85, ...SOFT },
  silbernacht: { cloud: 0x2a3654, lit: 0xccd8f4, glow: 0xdce6fc, wide: 0.5, strong: 0.65, ...SOFT },
  schwefel: { cloud: 0xb0965c, lit: 0xfdf3cc, glow: 0xfff8dc, wide: 0.36, strong: 0.85, ...SOFT },
  schwefelnacht: { cloud: 0x34303e, lit: 0xeadaa6, glow: 0xf4e8c0, wide: 0.5, strong: 0.65, ...SOFT },
  kupfer: { cloud: 0x64302c, lit: 0xffb070, glow: 0xffd49a, wide: 0.42, strong: 0.75, ...SOFT },
  kupfernacht: { cloud: 0x281d1a, lit: 0xd09c7c, glow: 0xf0ccaa, wide: 0.55, strong: 0.55, ...SOFT },
};
const BASE = heightAt(HORIZON, SKY);

/** `drift`: andere Wolken, damit ein zweiter Raum nicht denselben Ausschnitt zeigt */
export function skyTone(kit: Kit, hour: Hour, s: number, y: number, drift = 0): Tone {
  const stops = STOPS[hour], look = LOOK[hour], h = y - BASE, k = Math.max(1, stops.findIndex(([at]) => at > h)), [a, from] = stops[k - 1], [b, to] = stops[k];
  const tone = mix(rgb(from), rgb(to), (h - a) / (b - a)), [lx, ly] = isDay(hour) ? SUN : MOON, away = Math.hypot((s - lx * scaleAt(SKY)) * 0.8, y - heightAt(ly, SKY));
  // Lange Wolkenbänder, zur Lichtseite hin mit hellem Rand
  const at = (q: number) => kit.noise((s + drift) * 0.1 + (isDay(hour) ? 4 : 11), q * 0.36, 2) * 0.72 + kit.noise((s + drift) * 0.34, q * 1.1, 6) * 0.28, cloud = clamp((at(h) - look.from) * look.hard) * clamp(h / 1.1) * clamp((26 - h) / 14);
  const edge = clamp((at(h) - at(h - 0.8)) * look.rim) * clamp(1.15 - away / 26);
  return mix(mix(tone, mix(mix(rgb(look.cloud), tone, clamp(h / 24)), rgb(look.lit), edge * look.gleam), cloud * look.cover), rgb(look.glow), Math.exp(-away * look.wide) * look.strong);
}

const steps = (from: number, to: number, by: (at: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(out.at(-1)! + by(out.at(-1)!)); return out; };

/** Die Wolken der Glut haben feine Kanten: Dort ist das Netz enger, wo man es durch die Fenster sieht. */
export function sky(kit: Kit, p: Painting, hour: Hour): void {
  const fine = hour === "glut" ? 0.6 : 1, xs = steps(-60, 60, (s) => (Math.abs(s) < 18 ? 0.7 * fine : Math.abs(s) < 22 ? 0.7 : 2.4)), ys = steps(-22, 38, (y) => (y < 0 ? 3 : y > BASE - 1 && y < 13 ? 0.38 * fine : y < 16 ? 0.38 : 1.4)), tone = xs.map((s) => ys.map((y) => skyTone(kit, hour, s, y)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, spots = corners.map(([a, b]): V3 => bend(xs[a], ys[b], SKY));
    p.poly(spots, (q) => { const [a, b] = corners[spots.indexOf(q)]; return tone[a][b]; });
  }
  if (!isDay(hour)) stars(kit, p, hour);
}

function stars(kit: Kit, p: Painting, hour: Hour): void {
  const random = kit.rng("sterne-korridor"), r = SKY - 0.25;
  for (let i = 0; i < 420; i++) {
    const s = -50 + random() * 100, h = 3 + random() * 26, y = BASE + h, size = 0.028 + random() ** 4 * 0.09;
    p.poly([bend(s - size, y, r), bend(s, y - size, r), bend(s + size, y, r), bend(s, y + size, r)], mix(skyTone(kit, hour, s, y), mix(rgb(0xfff0d0), rgb(0x8a8ac0), random()), clamp((h - 2) / 9) * 0.85));
  }
}

/** Halbmesser im Fenster. Die Glut steht groß und tief hinter dem Dunst */
const RADIUS: Record<Hour, number> = { tag: 0.075, glut: 0.105, abend: 0.115, silber: 0.075, silbernacht: 0.115, schwefel: 0.075, schwefelnacht: 0.115, kupfer: 0.075, kupfernacht: 0.115 };
/** Die Sonne im Prolog, gemalt statt leuchtend: So bleibt sie tiefrot, oben heller als unten im Dunst. */
export function ember(p: Painting): void {
  const size = RADIUS.glut, n = 48, low = heightAt(SUN[1] - size, SUN_AT), high = heightAt(SUN[1] + size, SUN_AT);
  p.shape(Array.from({ length: n }, (_, i): V2 => { const a = (i / n) * Math.PI * 2; return [SUN[0] + Math.cos(a) * size, SUN[1] + Math.sin(a) * size]; }), SUN_AT, (q) => mix(rgb(0xf0341c), rgb(0xff9a48), (q[1] - low) / (high - low)));
}
/** Schmale Wolkenbänke quer vor der Sonne: Sie steht dahinter. Zu den Enden hin lösen sie sich im Himmel auf, unten glühen sie. */
const STREAKS: readonly (readonly [x: number, y: number, wide: number, high: number])[] = [[-2.5, 2.71, 0.62, 0.032], [-2.7, 2.642, 0.5, 0.022], [-2.36, 2.758, 0.34, 0.012], [-2.42, 2.6, 0.3, 0.011]];
const PARTS = 28;
export function streaks(kit: Kit, p: Painting): void {
  const r = SUN_AT - 0.3, own = (at: V2, tone: Tone, t: number): Tone => mix(tone, skyTone(kit, "glut", at[0] * scaleAt(SKY), heightAt(at[1], SKY)), Math.abs(t) ** 2.2);
  for (const [k, [x, y, wide, high]] of STREAKS.entries()) for (const [up, tone] of [[1, rgb(0x1c0b18)], [-1, rgb(0x8c2a20)]] as const) {
    const spot = (i: number, out: number): readonly [V2, number] => { const t = (i / PARTS) * 2 - 1, lump = 0.45 + 1.1 * kit.noise(t * 3.4 + k * 7, up, 9); return [[x + t * wide, y + kit.noise(t * 1.6, k, 5) * 0.012 + out * up * high * (1 - t * t) * lump * (up > 0 ? 1 : 0.5)], t]; };
    for (let i = 0; i < PARTS; i++) {
      const four = [spot(i, 0), spot(i + 1, 0), spot(i + 1, 1), spot(i, 1)], order = up > 0 ? four : four.reverse(), spots = order.map(([at]) => seen(at, r));
      p.poly(spots, (q) => { const [at, t] = order[spots.indexOf(q)]; return own(at, tone, t); });
    }
  }
}

/** Sonne oder Mond als Scheibe, zur Kamera gedreht */
export function disc(kit: Kit, hour: Hour): BufferGeometry {
  const r = RADIUS[hour] * scaleAt(SUN_AT), at = seen(isDay(hour) ? SUN : MOON, SUN_AT);
  return kit.place(kit.lathe([[0, 0], [r, 0], [0, 0.02]], { segments: 48, bevel: 0 }), { at, rotate: [90, 0, 0] });
}
