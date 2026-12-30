// Blätter und Halme an den Toren als offene Flächen für das Material `bild`: Jede Ecke hat ihre eigene Farbe, so liegt das Gegenlicht am Blattrand.
// Lieber wenige große Blätter als viele kleine: Was schmaler ist als ein Bildpunkt, flimmert.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { V3 } from "../kit/index.ts";

export type Rgb = readonly [number, number, number];
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => { const k = Math.min(1, Math.max(0, t)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

/** Gedämpftes, dunkles Grün für die gelbe Farbwelt von Kapitel 2. `RIM` ist die Sonne, die durch den Blattrand scheint. */
export const DEEP: Rgb = [19, 22, 13], SHADE: Rgb = [36, 43, 21], LEAF: Rgb = [66, 77, 33], LIT: Rgb = [116, 119, 48], RIM: Rgb = [212, 182, 92];

/** Umriss eines Efeublatts, eine Hälfte vom Stiel zur Spitze: Abstand von der Mitte und Weg entlang der Mittelrippe, in Blattlängen */
const IVY = [[0.4, 0.02], [0.56, 0.36], [0.27, 0.5]] as const;
/** Umriss eines Lindenblatts */
const LIME = [[0.36, 0.1], [0.46, 0.42], [0.24, 0.78]] as const;
export type Shape = "efeu" | "linde";
/** Grün in zwei Lagen: `base` steht immer da und ist so dunkel wie der Hof bei geschlossenem Tor. `sun` sind Blätter im Licht davor, sie blenden mit dem offenen Tor ein. */
export type Layers = { readonly base: Greens; readonly sun: Greens };
/** Farben eines Blatts: am Stiel, in der Fläche, an der Spitze */
export type Tones = readonly [Rgb, Rgb, Rgb];
export type Leaf = { readonly at: Vector3; /** Richtung der Spitze */ readonly along: Vector3; /** Oberseite */ readonly out: Vector3; readonly size: number; readonly tones: Tones; readonly shape?: Shape; /** Auch von hinten zu sehen */ readonly both?: boolean };

export class Greens {
  private points: number[] = []; private normals: number[] = []; private colors: number[] = []; private index: number[] = [];
  /** `shade`: Anteil der Umgebungsverdeckung, 0 bis 1 */
  private readonly shade: number;
  constructor(shade: number) { this.shade = Math.round(255 * shade); }
  get triangles(): number { return this.index.length / 3; }

  /** Fächer um die erste Ecke, mit `both` auch von hinten */
  fan(corners: readonly Vector3[], tones: readonly Rgb[], both = false): void {
    const n = new Vector3().crossVectors(corners[1]!.clone().sub(corners[0]!), corners[2]!.clone().sub(corners[0]!)).normalize();
    for (const s of both ? [1, -1] : [1]) {
      const k = this.points.length / 3;
      corners.forEach((c, i) => { this.points.push(c.x, c.y, c.z); this.normals.push(n.x * s, n.y * s, n.z * s); this.colors.push(...tones[i]!.map(Math.round), this.shade); });
      for (let i = 1; i < corners.length - 1; i++) this.index.push(k, ...(s > 0 ? [k + i, k + i + 1] : [k + i + 1, k + i]));
    }
  }

  /** Blatt aus zwei Hälften, an der Mittelrippe geknickt. Die linke liegt etwas mehr im Schatten, daran liest man die Form. */
  leaf({ at, along, out, size, tones: [stem, face, tip], shape = "efeu", both = false }: Leaf): void {
    const l = along.clone().normalize(), w = new Vector3().crossVectors(l, out).normalize(), up = new Vector3().crossVectors(w, l);
    const on = (s: number, t: number, h: number) => at.clone().addScaledVector(w, s * size).addScaledVector(l, t * size).addScaledVector(up, h * size);
    const half = shape === "efeu" ? IVY : LIME, base = on(0, 0, 0), end = on(0, 1, -0.12);
    for (const s of [-1, 1]) {
      const side = half.map(([a, t]) => on(s * a, t, -0.16 * a)), dim = (c: Rgb): Rgb => (s < 0 ? mix(c, DEEP, 0.26) : c), edge = side.map((_, i) => dim(mix(face, tip, i === 1 ? 0.75 : 0.35)));
      const corners = [base, ...side, end], tones = [stem, ...edge, dim(tip)];
      if (s > 0) this.fan(corners, tones, both);
      else this.fan([base, ...[...side, end].reverse()], [stem, ...[...edge, dim(tip)].reverse()], both);
    }
  }

  /** Halm: unten breit und dunkel, oben spitz und im Licht. `lean` ist der Weg der Spitze. */
  blade(foot: V3, lean: Vector3, wide: number, [low, mid, high]: Tones): void {
    const p = new Vector3(...foot), across = new Vector3(lean.z, 0, -lean.x).normalize().multiplyScalar(wide / 2);
    // Halme zeigen dem Betrachter ihre breite Seite, sonst wären sie von vorn dünner als ein Bildpunkt.
    across.set(Math.hypot(across.x, across.z), 0, across.z * 0.5);
    const knee = p.clone().addScaledVector(lean, 0.45).add(new Vector3(0, lean.y * 0.12, 0)), top = p.clone().add(lean);
    this.fan([p.clone().sub(across), p.clone().add(across), knee.clone().addScaledVector(across, 0.8), top, knee.clone().addScaledVector(across, -0.8)], [low, low, mid, high, mid], true);
  }

  done(): BufferGeometry {
    const g = new BufferGeometry(), n = this.points.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.points), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.normals), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.colors), 4, true));
    g.setIndex(this.index);
    g.userData.painted = true;
    return g;
  }
}
