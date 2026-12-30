// Gemalte Vielecke auf Zylindern um die Mitte des Gangs. Alle vier Fenster zeigen so dieselbe Landschaft, und beim Gehen
// verschieben sich nahe Türme gegen ferne Hügel. Orte nennt man, wie die Standardkamera sie in der Wand sieht (x ab Raummitte).
import { BufferAttribute, BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { V2, V3 } from "../kit/solid.ts";

/** Je Himmel eine Fassung. `tag`: Abendrot im Lehrsaal. `glut` und `abend`: Prolog, rote Glut hinter schwarzvioletten Wolken und die Nacht
 * danach. `silber` und `silbernacht`: Kapitel 1, heller Dunst ohne Sonnenscheibe und klare Mondnacht. `schwefel` und `schwefelnacht`:
 * Kapitel 2, gelber Dunst und eine Mondnacht, die am Horizont noch gelb ist. `kupfer` und `kupfernacht`: Kapitel 3, rostroter Abendhimmel und eine braune Nacht */
export type Hour = "tag" | "glut" | "abend" | "silber" | "silbernacht" | "schwefel" | "schwefelnacht" | "kupfer" | "kupfernacht";
export const isDay = (hour: Hour): boolean => hour !== "abend" && !hour.endsWith("nacht");
export type Tone = readonly [number, number, number];
export const rgb = (hex: number): Tone => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: Tone, b: Tone, t: number): Tone => a.map((v, i) => v + (b[i] - v) * clamp(t)) as unknown as Tone;

/** Standardkamera, vom Ursprung der Aussicht aus (Raummitte am Boden der Rückwand) */
const EYE = { y: 1.9, z: 12.5 } as const;
export const scaleAt = (r: number) => (EYE.z + r) / EYE.z;
export const heightAt = (y: number, r: number) => EYE.y + (y - EYE.y) * scaleAt(r);
/** Bogenlänge und Höhe auf dem Zylinder */
export const bend = (s: number, y: number, r: number): V3 => [Math.sin(s / r) * r, y, -Math.cos(s / r) * r];
export const seen = ([x, y]: V2, r: number): V3 => bend(x * scaleAt(r), heightAt(y, r), r);

/** Die Kamera reicht 60 m weit und steht 12,5 m vor den Fenstern, deshalb endet die Kulisse hier. */
export const SKY = 45, SUN_AT = 44.4;
/** Der Kraterrand liegt etwas über der Akademie: Auch die Einfahrt dicht über dem Boden sieht die Sonne noch über der Bank.
 * Stein und Ring stehen über der Quersprosse des Fensters (2,2 m), sonst läge sie quer vor dem Stein. */
export const HORIZON = 2.36, SUN: V2 = [-2.55, 2.66], MOON: V2 = [-1.18, 3.42], STONE: V2 = [-2.98, 2.27];

type Palette = { haze: number; near: number; town: number; stone: number; lamp: number; lit: number; rim: number };
export const PALETTE: Record<Hour, Palette> = {
  tag: { haze: 0xf0a060, near: 0x26151d, town: 0x743830, stone: 0x50282b, lamp: 0xffd890, lit: 0.12, rim: 0xffcf88 },
  glut: { haze: 0x742438, near: 0x0b0710, town: 0x24101c, stone: 0x170b14, lamp: 0xffae5c, lit: 0.34, rim: 0xe2542c },
  abend: { haze: 0x2c2a72, near: 0x070714, town: 0x14133a, stone: 0x0d0c1e, lamp: 0xffc060, lit: 0.55, rim: 0x8a92dc },
  silber: { haze: 0xb7c5d4, near: 0x3f4a5b, town: 0x606d82, stone: 0x515d71, lamp: 0xdee8f0, lit: 0.12, rim: 0xd9e3ec },
  silbernacht: { haze: 0x5b6c90, near: 0x101724, town: 0x28334e, stone: 0x1e283e, lamp: 0xffd49a, lit: 0.5, rim: 0xb4c6ee },
  schwefel: { haze: 0xecc88c, near: 0x504a58, town: 0x8a725f, stone: 0x74604e, lamp: 0xf6ecce, lit: 0.12, rim: 0xf4e4b0 },
  schwefelnacht: { haze: 0x85745f, near: 0x16151f, town: 0x383444, stone: 0x292635, lamp: 0xffd49a, lit: 0.5, rim: 0xdcc890 },
  kupfer: { haze: 0xd47a50, near: 0x2c1c1e, town: 0x7a4638, stone: 0x5c342e, lamp: 0xffdca0, lit: 0.3, rim: 0xffc890 },
  kupfernacht: { haze: 0x6c4438, near: 0x140e10, town: 0x3a2624, stone: 0x281a1a, lamp: 0xffc880, lit: 0.55, rim: 0xd8a07c },
};

type Paint = Tone | ((p: V3) => Tone);
export class Painting {
  points: number[] = []; colors: number[] = []; index: number[] = [];
  poly(corners: readonly V3[], paint: Paint): void {
    const k = this.points.length / 3;
    for (const p of corners) { this.points.push(...p); this.colors.push(...(typeof paint === "function" ? paint(p) : paint).map(Math.round), 0); }
    for (let i = 1; i < corners.length - 1; i++) this.index.push(k, k + i, k + i + 1);
  }
  /** Umriss in der Wandebene, gegen den Uhrzeigersinn, im Abstand r */
  shape(corners: readonly V2[], r: number, paint: Paint): void { this.poly(corners.map((p) => seen(p, r)), paint); }
  box(x0: number, x1: number, y0: number, y1: number, r: number, paint: Paint): void { this.shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, paint); }
  done(): BufferGeometry {
    const g = new BufferGeometry(), n = this.points.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.points), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => this.points[Math.floor(i / 2) * 3 + (i % 2)]), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.colors), 4, true));
    g.setIndex(this.index);
    g.userData.painted = true;
    return g;
  }
}

/** Nachbarn mit gleicher Farbe teilen sich ihre Ecken: gleiches Bild, weniger als die halbe Datei. */
export const joined = (painting: BufferGeometry): BufferGeometry => {
  const geometry = mergeVertices(painting, 1e-6), all = Array.from(geometry.index!.array);
  // Dreiecke ohne Fläche fallen beim Zusammenfassen auf eine Kante zusammen, die Prüfung der Modelle lehnt sie ab.
  return geometry.setIndex(all.filter((_, i) => { const [a, b, c] = all.slice(i - (i % 3), i - (i % 3) + 3); return a !== b && b !== c && a !== c; }));
};
