// Himmel hinter den vier Fenstern, je Tageszeit eine Bahn: Abendrot mit langen Wolkenbänken, später Nachtblau mit Mond und Sternen, in Kapitel 1 Silber.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bend, clamp, HORIZON, type Hour, heightAt, isDay, mix, MOON, type Painting, rgb, scaleAt, seen, SKY, SUN, SUN_AT, type Tone } from "./brush.ts";

/** Meter über dem Horizont → Farbe */
const STOPS: Record<Hour, readonly (readonly [number, number])[]> = {
  tag: [[-20, 0xffdc9c], [0, 0xffd08a], [1.2, 0xf8ac66], [3.2, 0xe07c52], [5.6, 0xb8554c], [8.4, 0x8a4450], [12.5, 0x5c3454], [18, 0x3c2c56], [34, 0x1e2048]],
  abend: [[-20, 0x74455a], [0, 0x6e4460], [1.6, 0x513c66], [4, 0x363464], [8, 0x252a56], [14, 0x191d42], [34, 0x101230]],
  silber: [[-20, 0xf7fafc], [0, 0xf4f8fc], [1.2, 0xe9f0f6], [3.2, 0xd6e1ea], [5.6, 0xc1cfdd], [8.4, 0xafbfcf], [12.5, 0x9eafc2], [18, 0x98a8bb], [34, 0x8f9fb2]],
};
const LOOK = { tag: { cloud: 0x7c3a48, lit: 0xffc888, glow: 0xfff0c0, wide: 0.36, strong: 0.85 }, abend: { cloud: 0x1c1a38, lit: 0x9aa4dc, glow: 0xa8b2ea, wide: 0.55, strong: 0.55 }, silber: { cloud: 0xa7b7c8, lit: 0xf3f7fb, glow: 0xfbfdfe, wide: 0.36, strong: 0.85 } } as const;
const BASE = heightAt(HORIZON, SKY);

export function skyTone(kit: Kit, hour: Hour, s: number, y: number): Tone {
  const stops = STOPS[hour], look = LOOK[hour], h = y - BASE, k = Math.max(1, stops.findIndex(([at]) => at > h)), [a, from] = stops[k - 1], [b, to] = stops[k];
  const tone = mix(rgb(from), rgb(to), (h - a) / (b - a)), [lx, ly] = isDay(hour) ? SUN : MOON, away = Math.hypot((s - lx * scaleAt(SKY)) * 0.8, y - heightAt(ly, SKY));
  // Lange Wolkenbänder, zur Lichtseite hin mit hellem Rand
  const at = (q: number) => kit.noise(s * 0.1 + (isDay(hour) ? 4 : 11), q * 0.36, 2) * 0.72 + kit.noise(s * 0.34, q * 1.1, 6) * 0.28, cloud = clamp((at(h) - 0.47) * 3.4) * clamp(h / 1.1) * clamp((26 - h) / 14);
  const edge = clamp((at(h) - at(h - 0.8)) * 4) * clamp(1.15 - away / 26);
  return mix(mix(tone, mix(mix(rgb(look.cloud), tone, clamp(h / 24)), rgb(look.lit), edge * 0.8), cloud * 0.72), rgb(look.glow), Math.exp(-away * look.wide) * look.strong);
}

const steps = (from: number, to: number, by: (at: number) => number): number[] => { const out = [from]; while (out.at(-1)! < to) out.push(out.at(-1)! + by(out.at(-1)!)); return out; };

export function sky(kit: Kit, p: Painting, hour: Hour): void {
  const xs = steps(-60, 60, (s) => (Math.abs(s) < 22 ? 0.7 : 2.4)), ys = steps(-22, 38, (y) => (y < 0 ? 3 : y < 16 ? 0.38 : 1.4)), tone = xs.map((s) => ys.map((y) => skyTone(kit, hour, s, y)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, spots = corners.map(([a, b]): V3 => bend(xs[a], ys[b], SKY));
    p.poly(spots, (q) => { const [a, b] = corners[spots.indexOf(q)]; return tone[a][b]; });
  }
  if (hour === "abend") stars(kit, p);
}

function stars(kit: Kit, p: Painting): void {
  const random = kit.rng("sterne-korridor"), r = SKY - 0.25;
  for (let i = 0; i < 420; i++) {
    const s = -50 + random() * 100, h = 3 + random() * 26, y = BASE + h, size = 0.028 + random() ** 4 * 0.09;
    p.poly([bend(s - size, y, r), bend(s, y - size, r), bend(s + size, y, r), bend(s, y + size, r)], mix(skyTone(kit, hour0, s, y), mix(rgb(0xfff0d0), rgb(0x8a8ac0), random()), clamp((h - 2) / 9) * 0.85));
  }
}
const hour0: Hour = "abend";

/** Sonne oder Mond als Scheibe, zur Kamera gedreht */
export function disc(kit: Kit, hour: Hour): BufferGeometry {
  const r = (isDay(hour) ? 0.075 : 0.115) * scaleAt(SUN_AT), at = seen(isDay(hour) ? SUN : MOON, SUN_AT);
  return kit.place(kit.lathe([[0, 0], [r, 0], [0, 0.02]], { segments: 48, bevel: 0 }), { at, rotate: [90, 0, 0] });
}
