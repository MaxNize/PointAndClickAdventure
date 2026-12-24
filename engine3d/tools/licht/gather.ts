// Licht an einem Punkt: direkt von den Lampen und über Flächen. Ohne Zufall aus der Umgebung, jeder Punkt würfelt aus
// seiner eigenen Nummer. So ist das Ergebnis unabhängig davon, welcher Kern ihn rechnet.
//
// Einheiten wie in three: E ist die Bestrahlungsstärke, sichtbar wird `E · Albedo / π`. Eine Fläche strahlt also
// `E · Albedo / π` ab, und ein Raum, der überall L strahlt, gibt `E = π · L`.
import { createCaster, type Bvh } from "./bvh.ts";

export type RGB = [number, number, number];
export type BakeLamp = {
  name: string; type: "sun" | "point" | "spot";
  position: RGB; target: RGB;
  /** Farbe linear mal Stärke */
  color: RGB;
  /** Reichweite, 0 = unbegrenzt */
  range: number; decay: number;
  /** Kosinus des Kegels außen und dort, wo der weiche Rand beginnt */
  cone: [outer: number, inner: number];
  /** Größe der Lampe (m), macht den gebackenen Schatten weich */
  radius: number;
  /** Auch das direkte Licht backen (`bake: full`) */
  full: boolean;
  /** Steht nur in der Lichtdatei: kein Abpraller, und Figuren haben sie nicht in Echtzeit. */
  only: boolean;
  /** Schaltbare Schicht: 0 = immer an, sonst ihre Nummer ab 1 */
  slot: number;
};
export type Ambient = { /** Farbe linear mal Stärke */ sky: RGB; ground: RGB; /** Anteil ohne Verdeckung */ floor: number; /** Treffer näher als das verdecken anteilig (m) */ reach: number };

/** Alles, was ein Kern zum Rechnen braucht. Nur Zahlen und geteilter Speicher. */
export type GatherScene = {
  bvh: Bvh;
  /** Albedo je Dreieck, schon entsättigt */
  albedo: Float32Array;
  /** Drei Stützstellen je Dreieck, −1 = keine: Dort rechnet der Treffer sein direktes Licht selbst. */
  knots: Int32Array;
  /** 1 = zu groß für die Stützstellen, direktes Licht am Treffer rechnen (Sonnenfleck auf den Dielen) */
  coarse: Uint8Array;
  /** Licht je Stützstelle aus dem vorigen Durchgang, je Stützstelle `3 · (1 + states)` Zahlen */
  direct: Float32Array; indirect: Float32Array;
  /** Zahl der schaltbaren Schichten. Alle rechnen mit denselben Strahlen. */
  states: number;
  lamps: BakeLamp[]; ambient: Ambient;
};
/**
 * Sieben Zahlen je Punkt: Bestrahlungsstärke (3), Σ Leuchtdichte · Richtung (3), Σ Leuchtdichte. Die letzten vier zählen jede
 * Richtung gleich, nicht nach Kosinus: Daraus folgt, wie sich das Licht ändert, wenn das Relief die Fläche kippt.
 */
export const WIDE = 7;
/** Flacher als das zählt eine Richtung nicht mehr mit vollem Gewicht, sonst rauscht ihre Summe. */
const GRAZE = 0.1;
export const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export type Gathered = { ambient: Float32Array; near: Float32Array; far: Float32Array; /** Je schaltbarer Schicht `WIDE` Zahlen, nah und fern zusammen */ states: Float32Array; /** Anteil der Strahlen, die eine Rückseite treffen. Über der Hälfte steckt der Punkt in etwas. */ inside: number };

/** Abstand des Startpunkts von der Fläche (m) */
const LIFT = 0.002;
/** Treffer näher als das zählen als `near` (m): Ultra rechnet diesen Teil später in Echtzeit. */
export const NEAR = 1.5;
const FAR = 60, GOLDEN = 2.399963229728653;

/** Gleichverteilte Zahl aus zwei ganzen Zahlen */
export function noise(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function createGather({ bvh, albedo, knots, coarse, direct, indirect, lamps, ambient, states }: GatherScene) {
  const ray = createCaster(bvh), where = new Uint32Array(bvh.order.length), wideE = 3 * (1 + states), E = new Float32Array(wideE);
  bvh.order.forEach((id, i) => { where[id] = i; });

  /**
   * Direktes Licht aller Lampen, die abprallen (`all`, 3 Zahlen je Schicht), der ganz gebackenen (`full`, `WIDE` je Schicht) und
   * davon derer ohne eigene Schicht, die es nur in der Lichtdatei gibt (`only`). `soft`: Schattenstrahlen je großer Lampe
   */
  function lit(x: number, y: number, z: number, nx: number, ny: number, nz: number, seed: number, soft: number, all: Float32Array, full?: Float32Array, only?: Float32Array): void {
    all.fill(0); full?.fill(0); only?.fill(0);
    x += nx * LIFT; y += ny * LIFT; z += nz * LIFT;
    for (let l = 0; l < lamps.length; l++) {
      const lamp = lamps[l]!;
      if (lamp.only && !full) continue;
      const sun = lamp.type === "sun", from = lamp.position, to = lamp.target;
      let dx = from[0] - (sun ? to[0] : x), dy = from[1] - (sun ? to[1] : y), dz = from[2] - (sun ? to[2] : z);
      const d = Math.hypot(dx, dy, dz);
      dx /= d; dy /= d; dz /= d;
      // Ohne Richtung (Messpunkt im Raum) zählt das Licht aus allen Richtungen, eine Lampe also ein Viertel: `E = Farbe · g` in render/baked/shape.ts.
      const facing = nx || ny || nz ? dx * nx + dy * ny + dz * nz : 0.25;
      let k = facing;
      if (k <= 0) continue;
      if (!sun) {
        k /= Math.max(d ** lamp.decay, 0.01);
        if (lamp.range) k *= Math.max(0, 1 - (d / lamp.range) ** 4) ** 2;
        if (lamp.type === "spot") {
          const ax = from[0] - to[0], ay = from[1] - to[1], az = from[2] - to[2], c = (ax * dx + ay * dy + az * dz) / Math.hypot(ax, ay, az), s = Math.min(1, Math.max(0, (c - lamp.cone[0]) / Math.max(1e-6, lamp.cone[1] - lamp.cone[0])));
          k *= s * s * (3 - 2 * s);
        }
      }
      if (k <= 1e-6) continue;
      const rays = !sun && lamp.radius > 0 ? soft : 1;
      let seen = 0;
      for (let i = 0; i < rays; i++) {
        if (sun) { if (!ray.any(x, y, z, dx, dy, dz, FAR)) seen++; continue; }
        // Punkt auf der Kugel der Lampe, gleichmäßig in der Höhe, mit dem goldenen Winkel gedreht
        let px = from[0] - x, py = from[1] - y, pz = from[2] - z;
        if (rays > 1) { const h = 1 - (2 * (i + noise(seed, l * 2 + 11))) / rays, r = Math.sqrt(Math.max(0, 1 - h * h)) * lamp.radius, a = i * GOLDEN + noise(seed, l * 2 + 12) * 6.283; px += Math.cos(a) * r; py += h * lamp.radius; pz += Math.sin(a) * r; }
        const q = Math.hypot(px, py, pz);
        if (!ray.any(x, y, z, px / q, py / q, pz / q, q - 0.01)) seen++;
      }
      if (!seen) continue;
      k *= seen / rays;
      if (!lamp.only) for (let c = 0; c < 3; c++) all[lamp.slot * 3 + c]! += lamp.color[c]! * k;
      for (const into of lamp.full ? [full?.subarray(lamp.slot * WIDE, (lamp.slot + 1) * WIDE), lamp.only && !lamp.slot ? only : undefined] : []) if (into) { const s = (luminance(...lamp.color) * k) / (nx || ny || nz ? Math.max(GRAZE, facing) : 1); for (let c = 0; c < 3; c++) into[c]! += lamp.color[c]! * k; into[3]! += s * dx; into[4]! += s * dy; into[5]! += s * dz; into[6]! += s; }
    }
  }

  /** Richtung (0, 0, 0): Licht aus allen Richtungen für die Messpunkte im Raum */
  function gather(x: number, y: number, z: number, nx: number, ny: number, nz: number, rays: number, seed: number, out: Gathered): void {
    const { ambient: A, near: N, far: F, states: S } = out;
    A.fill(0); N.fill(0); F.fill(0); S.fill(0);
    const around = !nx && !ny && !nz;
    let tx = 0, ty = nz, tz = -ny;
    if (Math.abs(nx) > 0.8) { tx = -nz; ty = 0; tz = nx; }
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l; ty /= l; tz /= l;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    x += nx * LIFT; y += ny * LIFT; z += nz * LIFT;
    const turn = noise(seed, 1) * 6.283185, shift = noise(seed, 2);
    let inside = 0;
    for (let i = 0; i < rays; i++) {
      // Kosinusgewichtet: Dichte ~ cos, jeder Strahl zählt gleich.
      const q = (i + shift) / rays, r = Math.sqrt(q), a = i * GOLDEN + turn, p = Math.cos(a) * r, s = Math.sin(a) * r, w = Math.sqrt(1 - q);
      let dx = tx * p + bx * s + nx * w, dy = ty * p + by * s + ny * w, dz = tz * p + bz * s + nz * w;
      if (around) { dy = 1 - 2 * q; const flat = Math.sqrt(Math.max(0, 1 - dy * dy)); dx = Math.cos(a) * flat; dz = Math.sin(a) * flat; }
      const hit = ray.nearest(x, y, z, dx, dy, dz, FAR), t = ray.t, up = dy * 0.5 + 0.5;
      const open = ambient.floor + (1 - ambient.floor) * (hit ? Math.min(1, t / ambient.reach) : 1);
      const wide = around ? 1 : 1 / Math.max(GRAZE, w), add = (into: Float32Array, r: number, g: number, b: number, o = 0) => { const s = luminance(r, g, b) * wide; into[o]! += r; into[o + 1]! += g; into[o + 2]! += b; into[o + 3]! += s * dx; into[o + 4]! += s * dy; into[o + 5]! += s * dz; into[o + 6]! += s; };
      const tint = (c: number) => (ambient.ground[c]! + (ambient.sky[c]! - ambient.ground[c]!) * up) * open;
      add(A, tint(0), tint(1), tint(2));
      if (!hit) continue;
      if (ray.back) { inside++; continue; }
      const { id, u, v } = ray, k0 = knots[id * 3]!, into = t < NEAR ? N : F;
      if (k0 < 0 || coarse[id]) {
        const g = where[id]! * 9, T = bvh.tri, ux = T[g + 3]!, uy = T[g + 4]!, uz = T[g + 5]!, vx = T[g + 6]!, vy = T[g + 7]!, vz = T[g + 8]!;
        let hx = uy * vz - uz * vy, hy = uz * vx - ux * vz, hz = ux * vy - uy * vx;
        const h = Math.hypot(hx, hy, hz);
        hx /= h; hy /= h; hz /= h;
        lit(x + dx * t, y + dy * t, z + dz * t, hx, hy, hz, seed * 31 + i, 1, E);
      } else E.fill(0);
      if (k0 >= 0) {
        const a0 = k0 * wideE, a1 = knots[id * 3 + 1]! * wideE, a2 = knots[id * 3 + 2]! * wideE, o = 1 - u - v, own = coarse[id] ? 0 : 1;
        for (let c = 0; c < wideE; c++) E[c]! += o * (own * direct[a0 + c]! + indirect[a0 + c]!) + u * (own * direct[a1 + c]! + indirect[a1 + c]!) + v * (own * direct[a2 + c]! + indirect[a2 + c]!);
      }
      const R = albedo[id * 3]!, G = albedo[id * 3 + 1]!, B = albedo[id * 3 + 2]!;
      add(into, R * E[0]!, G * E[1]!, B * E[2]!);
      for (let s = 1; s <= states; s++) { const r = E[s * 3]!, g = E[s * 3 + 1]!, b = E[s * 3 + 2]!; if (r || g || b) add(S, R * r, G * g, B * b, (s - 1) * WIDE); }
    }
    for (let c = 0; c < WIDE; c++) { A[c]! /= rays; N[c]! /= rays; F[c]! /= rays; }
    for (let c = 0; c < S.length; c++) S[c]! /= rays;
    out.inside = inside / rays;
  }
  return { lit, gather };
}
