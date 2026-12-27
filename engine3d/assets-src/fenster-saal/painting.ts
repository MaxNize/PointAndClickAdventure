// Gemalte Vielecke für die Aussicht und ihre Farben. RGB der Vertexfarbe ist die sichtbare Farbe (`bild`), A = 0 heißt:
// keine Umgebungsverdeckung. Orte in der Ferne nennt man so, wie die Standardkamera sie in der Fensteröffnung sieht. Alles
// steht auf Zylindern um das Fenster: Auch gedreht und aus dem Gespräch bleibt der Rand der Kulisse außer Sicht.
import { BufferAttribute, BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import { WINDOW } from "./measures.ts";

/** So viele Bilder hat die Landschaft von `tag` bis `daemmerung`. Je mehr, desto kleiner der Schritt, wenn eines verschwindet. */
export const HOURS = 9;
/** Farbwelten mit eigener Fassung: `nigredo` im Prolog, `albedo` in Kapitel 1 */
export type World = "nigredo" | "albedo";
/** Stände, die das Spiel in der Farbwelt zeigt. Kapitel 1 kennt nur die letzte Sonne in Woche 19 und die Dämmerung (`licht.json`). */
export const SHOWN: Record<World, readonly number[]> = { nigredo: Array.from({ length: HOURS }, (_, i) => i), albedo: [5, 6, 7, 8] };
export type Tone = readonly [number, number, number];
export const rgb = (hex: number): Tone => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: Tone, b: Tone, t: number): Tone => a.map((v, i) => v + (b[i] - v) * clamp(t)) as unknown as Tone;

/** Standardkamera, vom Ursprung des Fensters aus gesehen (base.json) */
export const EYE: V3 = [4.5 - WINDOW.x, 3.6 - WINDOW.sill, 12.6];
/** Größe in der Öffnung → Größe in der Tiefe z */
export const scaleAt = (z: number) => (EYE[2] - z) / EYE[2];
/** Bogenlänge `s` und Höhe auf dem Zylinder mit Halbmesser `r` */
export const bend = (s: number, y: number, r: number): V3 => [Math.sin(s / r) * r, y, -Math.cos(s / r) * r];
export const heightAt = (y: number, z: number) => EYE[1] + (y - EYE[1]) * scaleAt(z);
export const seen = (x: number, y: number, z: number): V3 => bend(x * scaleAt(z), heightAt(y, z), -z);

/** Die Kamera reicht 60 m weit und steht bis 13,7 m vor dem Fenster, deshalb endet die Kulisse hier. Die Sonne sitzt vor dem Himmel. */
export const SKY = -45, SUNK_AT = -44.4, HORIZON = 0.66, SUN: V2 = [0.6, 0.79], STONE: V2 = [0.05, 0.6];

/** Name des Teils: Anfang und Ende heißen, die Bilder dazwischen zählen. */
export const hourName = (hour: number): string => (hour === 0 ? "aussicht-tag" : hour === HOURS - 1 ? "aussicht-daemmerung" : `aussicht-${hour}`);

export class Painting {
  points: number[] = []; colors: number[] = []; index: number[] = [];
  poly(corners: readonly V3[], paint: Tone | ((p: V3) => Tone)): void {
    const k = this.points.length / 3;
    for (const p of corners) {
      this.points.push(...p);
      this.colors.push(...(typeof paint === "function" ? paint(p) : paint).map(Math.round), 0);
    }
    for (let i = 1; i < corners.length - 1; i++) this.index.push(k, k + i, k + i + 1);
  }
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
