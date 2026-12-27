// Gemalte Vielecke auf Zylindern um die Mitte des Gangs. Alle vier Fenster zeigen so dieselbe Landschaft, und beim Gehen
// verschieben sich nahe Türme gegen ferne Hügel. Orte nennt man, wie die Standardkamera sie in der Wand sieht (x ab Raummitte).
import { BufferAttribute, BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";

/** `silber`: derselbe Tag in der Farbwelt von Kapitel 1, heller Dunst ohne Sonnenscheibe */
export type Hour = "tag" | "abend" | "silber";
export const isDay = (hour: Hour): boolean => hour !== "abend";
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
  abend: { haze: 0x4c3a60, near: 0x0c0b17, town: 0x201a30, stone: 0x16111f, lamp: 0xffc868, lit: 0.55, rim: 0x8590cc },
  silber: { haze: 0xb7c5d4, near: 0x3f4a5b, town: 0x606d82, stone: 0x515d71, lamp: 0xdee8f0, lit: 0.12, rim: 0xd9e3ec },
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
