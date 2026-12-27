// Die Landschaft hinter dem großen Fenster als echte Körper. Ihr Licht steht je Ecke fest, je Farbwelt und Stand zwischen Tag und
// Dämmerung ein Satz Farben. Alle Stände teilen sich dieselben Ecken, deshalb kostet ein Stand in der Datei nur seine Farben.
import { BufferAttribute, BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bend, clamp, HOURS, mix, rgb, scaleAt, seen, SHOWN, type Tone, type World } from "./painting.ts";

type Tones = { haze: Tone; rim: Tone; sun: number; dim: Tone; grey: number; lamp: Tone };
/** Ein Stand in einer Farbwelt: `hour` von 0 (Tag) bis `HOURS − 1` (Dämmerung), `late` von 0 im ersten gezeigten Stand bis 1 */
export type Light = Tones & { world: World; hour: number; late: number };
/** Farbe einer Ecke in einem Stand */
export type Tint = (l: Light) => Tone;
/** Je Farbwelt Tag und Dämmerung, `dim` tönt die eigene Farbe der Dinge, `grey` nimmt ihr vorher das Rot. Farben wie in der Aussicht des Korridors (`PALETTE` in brush.ts) */
const ENDS: Record<World, readonly [day: Tones, dusk: Tones]> = {
  nigredo: [
    { haze: rgb(0x742438), rim: rgb(0xe2542c), sun: 0.95, dim: [0.46, 0.4, 0.66], grey: 0, lamp: rgb(0xffae5c) },
    { haze: rgb(0x2c2a72), rim: rgb(0x8a92dc), sun: 0.36, dim: [0.24, 0.4, 1.15], grey: 0, lamp: rgb(0xffc060) },
  ],
  albedo: [
    { haze: rgb(0xb7c5d4), rim: rgb(0xe6eef6), sun: 0.7, dim: [1.85, 2.1, 2.5], grey: 0.85, lamp: rgb(0xffe2b4) },
    { haze: rgb(0x5b6c90), rim: rgb(0xb4c6ee), sun: 0.42, dim: [0.77, 0.98, 1.5], grey: 0.85, lamp: rgb(0xffd49a) },
  ],
};
export const lightOf = (world: World, hour: number): Light => {
  const [day, dusk] = ENDS[world], first = SHOWN[world][0], late = (hour - first) / (HOURS - 1 - first), at = (k: "haze" | "rim" | "dim" | "lamp") => mix(day[k], dusk[k], late);
  return { world, hour, late, haze: at("haze"), rim: at("rim"), dim: at("dim"), lamp: at("lamp"), sun: day.sun + (dusk.sun - day.sun) * late, grey: day.grey };
};
/** Eigene Farbe im Schatten dieses Stands */
export const shade = (own: Tone, { dim, grey }: Light): Tone => { const y = own[0] * 0.3 + own[1] * 0.59 + own[2] * 0.11; return own.map((v, i) => (v + (y - v) * grey) * dim[i]) as unknown as Tone; };
/** Richtung zur Sonne: tief, hinten rechts */
const SUN: V3 = [0.42, 0.3, -0.86];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Fläche der Farbe `own` mit Außennormale `n`: Gegenlicht auf allem, was sich zur Sonne neigt, davor `fog` Dunst */
export function lit(own: Tone, n: V3, fog: number, edge = 1): Tint {
  const sun = clamp(dot(n, SUN) * 1.5) * edge, sky = clamp(n[1]) * 0.12;
  return (l) => mix(mix(shade(own, l).map((v) => v * (1 + sky)) as unknown as Tone, l.rim, sun * l.sun * 0.8), l.haze, fog);
}
/** Fenster oder Laterne: brennt ab dem Stand `from`, davor eine dunkle Scheibe */
export function lamp(from: number, power: number, fog: number, pane: Tone = [30, 18, 26]): Tint {
  return (l) => mix(l.hour >= from ? mix(rgb(0xd0602c), l.lamp, power) : shade(pane, l), l.haze, l.hour >= from ? fog * 0.45 : fog);
}
/** Wann ein Fenster angeht: wenige brennen schon bei Sonne, die meisten nie */
export const dawnOf = (u: number, share = 0.36): number => (u < 0.05 ? 0 : u < share ? 1 + Math.floor(((u - 0.05) / (share - 0.05)) * (HOURS - 1)) : HOURS);

/** Standort mit eigenem Maßstab: x nach rechts, y nach oben, z zum Betrachter hin */
export type Place = { at: V3; k: number; turn: number };
/** Fuß in der Tiefe z, Maße in Metern der Fensteröffnung, wie die Standardkamera sie sieht */
export const onView = (x: number, z: number, turn = 0): Place => ({ at: seen(x, 0, z), k: scaleAt(z), turn: (x * scaleAt(z)) / -z + turn });
/** Auf dem Boden im Krater, Maße in Metern */
export const onGround = (x: number, y: number, depth: number, turn = 0): Place => { const s = x * scaleAt(-depth); return { at: bend(s, y, depth), k: 1, turn: s / depth + turn }; };
const spin = (p: Place, [x, y, z]: V3): V3 => { const c = Math.cos(p.turn), s = Math.sin(p.turn); return [x * c - z * s, y, x * s + z * c]; };
export const spot = (p: Place, v: V3): V3 => { const [x, y, z] = spin(p, v); return [p.at[0] + x * p.k, p.at[1] + y * p.k, p.at[2] + z * p.k]; };

type Paint = Tint | ((n: V3, p: V3) => Tint);
/** Eine Funktion mit zwei Angaben malt je Ecke, eine mit einer gilt für die ganze Fläche. */
const tintAt = (paint: Paint, n: V3, p: V3): Tint => (paint.length === 2 ? (paint as (n: V3, p: V3) => Tint)(n, p) : (paint as Tint));

export class Scenery {
  points: number[] = []; tints: Tint[] = []; index: number[] = [];
  private put(p: V3, tint: Tint): number { this.points.push(...p); return this.tints.push(tint) - 1; }
  /** Ebenes, gewölbtes Vieleck in Maßen des Standorts, von außen gesehen gegen den Uhrzeigersinn */
  face(place: Place, corners: readonly V3[], paint: Paint): void {
    const [a, b, c] = corners, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], long = Math.hypot(...n) || 1;
    const away = spin(place, [n[0] / long, n[1] / long, n[2] / long]), k = corners.map((p) => this.put(spot(place, p), tintAt(paint, away, p)))[0];
    for (let i = 1; i < corners.length - 1; i++) this.index.push(k, k + i, k + i + 1);
  }
  /** Rechteck, das zum Betrachter zeigt */
  pane(place: Place, x: number, y: number, z: number, w: number, h: number, paint: Paint): void { this.face(place, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], paint); }
  /** Spitzbogenfenster, `turn` um die Achse eines runden Baus mit Halbmesser `r` */
  arch(place: Place, x: number, y: number, z: number, w: number, h: number, paint: Paint): void { this.face(place, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h * 0.66, z], [x + w * 0.3, y + h * 0.88, z], [x, y + h, z], [x - w * 0.3, y + h * 0.88, z], [x - w / 2, y + h * 0.66, z]], paint); }
  /** Kasten ohne Boden und Rückseite, Mitte unten bei x, y, z */
  box(place: Place, [x, y, z]: V3, [w, h, d]: V3, paint: Paint): void {
    const [l, r, b, t, f, k] = [x - w / 2, x + w / 2, y, y + h, z + d / 2, z - d / 2];
    this.face(place, [[l, b, f], [r, b, f], [r, t, f], [l, t, f]], paint);
    this.face(place, [[r, b, f], [r, b, k], [r, t, k], [r, t, f]], paint);
    this.face(place, [[l, b, k], [l, b, f], [l, t, f], [l, t, k]], paint);
    this.face(place, [[l, t, f], [r, t, f], [r, t, k], [l, t, k]], paint);
  }
  /** Netz des Kits. Was vom Betrachter abgewandt ist, fehlt. */
  solid(place: Place, g: BufferGeometry, paint: Paint): void {
    const { position: p, normal: n } = g.attributes, map = new Map<number, number>(), soup = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
    const at = (i: number): V3 => [p.getX(i), p.getY(i), p.getZ(i)], way = (i: number): V3 => [n.getX(i), n.getY(i), n.getZ(i)];
    const put = (i: number) => { if (!map.has(i)) map.set(i, this.put(spot(place, at(i)), tintAt(paint, spin(place, way(i)), at(i)))); return map.get(i)!; };
    for (let i = 0; i < soup.length; i += 3) { const t = soup.slice(i, i + 3); if (Math.max(...t.map((v) => n.getZ(v))) > -0.35) this.index.push(...t.map(put)); }
  }
  /** Vielecke direkt im Raum */
  sheet(corners: readonly V3[], tints: readonly Tint[]): void { const k = corners.map((p, i) => this.put(p, tints[i]))[0]; for (let i = 1; i < corners.length - 1; i++) this.index.push(k, k + i, k + i + 1); }
  /** Je Stand ein Netz. Ecken, Normalen und Reihenfolge sind dieselben Felder. */
  painted(stands: readonly Light[]): BufferGeometry[] {
    const n = this.tints.length, index = new BufferAttribute(Uint32Array.from(this.index), 1);
    const shared = { position: new BufferAttribute(Float32Array.from(this.points), 3), normal: new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3), uv: new BufferAttribute(new Float32Array(n * 2), 2) };
    return stands.map((l) => {
      const g = new BufferGeometry(), colors = new Uint8Array(n * 4);
      this.tints.forEach((tint, i) => colors.set(tint(l).map((v) => Math.round(Math.min(255, v))), i * 4));
      for (const [name, a] of Object.entries(shared)) g.setAttribute(name, a);
      g.setAttribute("color", new BufferAttribute(colors, 4, true));
      g.setIndex(index);
      g.userData.painted = true;
      return g;
    });
  }
}
/** Drehkörper aus Halbmesser und Höhe von unten nach oben. Offene Enden bekommen einen Deckel. */
export function turned(kit: Kit, line: readonly (readonly [r: number, y: number])[], segments: number, x = 0, z = 0): BufferGeometry {
  const first = line[0], last = line[line.length - 1], solid: V2[] = [...(first[0] > 0 ? [[0, first[1]] as V2] : []), ...line.map(([r, y]): V2 => [r, y]), ...(last[0] > 0 ? [[0, last[1]] as V2] : [])];
  return kit.place(kit.lathe(solid, { segments, bevel: 0 }), { at: [x, 0, z] });
}
