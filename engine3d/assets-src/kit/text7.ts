// Schrift als Körper: eine Schilderschrift aus Strichen auf einem Raster von 7 Einheiten Höhe, wie graviert oder gestanzt.
// Keine Schriftdatei, jeder Buchstabe ist hier gezeichnet. Kleinbuchstaben werden groß gesetzt.
import type { BufferGeometry } from "three";
import { extrude } from "./geom.ts";
import { CrossSection } from "./manifold.ts";
import { roundCorners } from "./outline.ts";
import { merge, place, type V2 } from "./solid.ts";

/** Striche durch „|“ getrennt, Punkte „x,y“. „*“ rundet die Ecke, „o“ am Ende schließt den Strich. */
const GLYPHS: Record<string, string> = {
  A: "0,0 2,7 4,0|0.7,2.3 3.3,2.3", B: "0,0 0,7 3.7,7* 3.7,3.8* 0,3.8|2,3.8 4,3.8* 4,0* 0,0", C: "4,5.4 4,7* 0,7* 0,0* 4,0* 4,1.6",
  D: "0,0 0,7 4,7* 4,0* 0,0 0,1", E: "4,7 0,7 0,0 4,0|0,3.7 3.2,3.7", F: "4,7 0,7 0,0|0,3.7 3.2,3.7", G: "4,5.4 4,7* 0,7* 0,0* 4,0* 4,3.3 2.4,3.3",
  H: "0,0 0,7|4,0 4,7|0,3.6 4,3.6", I: "0,0 0,7", J: "3.4,7 3.4,0* 0,0* 0,1.8", K: "0,0 0,7|4,7 0,2.8|1.4,4.2 4,0", L: "0,7 0,0 3.8,0",
  M: "0,0 0,7 2.5,2.4 5,7 5,0", N: "0,0 0,7 4,0 4,7", O: "0,0* 4,0* 4,7* 0,7*o", P: "0,0 0,7 4,7* 4,3.2* 0,3.2", Q: "0,0* 4,0* 4,7* 0,7*o|2.6,1.6 4.4,-0.6",
  R: "0,0 0,7 4,7* 4,3.4* 0,3.4|2,3.4 4,0", S: "4,5.5 4,7* 0,7* 0,3.6* 4,3.6* 4,0* 0,0* 0,1.5", T: "0,7 4.4,7|2.2,7 2.2,0", U: "0,7 0,0* 4,0* 4,7",
  V: "0,7 2,0 4,7", W: "0,7 1.4,0 3,5 4.6,0 6,7", X: "0,0 4,7|0,7 4,0", Y: "0,7 2.1,3.4 4.2,7|2.1,3.4 2.1,0", Z: "0,7 4,7 0,0 4,0",
  "0": "0,0* 4,0* 4,7* 0,7*o|1.4,2.2 2.6,4.8", "1": "0,5.4 1.6,7 1.6,0", "2": "0,5.5 0,7* 4,7* 4,4* 0,0 4,0", "3": "0,7 4,7 1.8,4.1 4,4.1* 4,0* 0,0* 0,1.2",
  "4": "3,0 3,7 0,2 4.2,2", "5": "3.8,7 0,7 0,4 4,4* 4,0* 0,0* 0,1.2", "6": "3.8,7 0,7* 0,0* 4,0* 4,4* 0,4", "7": "0,7 4,7 1.4,0",
  "8": "0.2,3.8* 3.8,3.8* 3.8,7* 0.2,7*o|0,0* 4,0* 4,3.8* 0,3.8*o", "9": "0.2,0 4,0* 4,7* 0,7* 0,3* 4,3",
  ".": "0,0 0.02,0", ",": "0.3,0.1 0,-1", ":": "0,1.2 0.02,1.2|0,4.6 0.02,4.6", "!": "0,7 0,2.2|0,0 0.02,0", "?": "0,5.5 0,7* 4,7* 4,3.8* 2,3.8* 2,2.2|2,0 2.02,0",
  "-": "0,3.4 2.6,3.4", "–": "0,3.4 4,3.4", "+": "0,3.4 3.6,3.4|1.8,1.6 1.8,5.2", "=": "0,2.4 3.4,2.4|0,4.6 3.4,4.6", "/": "0,-0.4 3,7.4", "&": "4.4,0 0.6,5 0.6,7* 3.2,7* 3.2,4.6* 0,3* 0,0* 3,0* 4.4,2.8",
  "(": "1.4,8 0,6* 0,1* 1.4,-1", ")": "0,8 1.4,6* 1.4,1* 0,-1", "→": "0,3.5 5,3.5|3.2,5.4 5,3.5 3.2,1.6", "×": "0,1.8 3.2,5|0,5 3.2,1.8", "%": "0,0 4.4,7|0.5,5.8 0.52,5.8|3.9,1.2 3.92,1.2", "'": "0,7 0,5.4",
};
const UMLAUTS: Record<string, string> = { Ä: "A", Ö: "O", Ü: "U" };
const DOTS = "0.9,8.9 0.92,8.9|3.1,8.9 3.12,8.9";
const SHARP_S = "0,0 0,7* 3.6,7* 3.6,4* 1.6,4|2,4 4,4* 4,0* 1.6,0";

type Stroke = { points: V2[]; closed: boolean };
function strokes(char: string): Stroke[] {
  const source = char === "ß" || char === "ẞ" ? SHARP_S : UMLAUTS[char] ? `${GLYPHS[UMLAUTS[char]]}|${DOTS}` : GLYPHS[char];
  if (!source) throw new Error(`text7 kennt das Zeichen „${char}“ nicht`);
  return source.split("|").map((part) => {
    const closed = part.endsWith("o"), items = part.replace(/o$/, "").split(" ");
    const points = items.map((p) => p.replace("*", "").split(",").map(Number) as unknown as V2);
    return { points: roundCorners(points, (i) => (items[i].endsWith("*") ? 1.9 : 0), { segments: 5, closed, minAngle: 1 }), closed };
  });
}

export type TextOptions = {
  /** Höhe der Großbuchstaben in Metern. */
  height: number;
  /** Dicke des Körpers entlang +Z. */
  depth?: number;
  /** Strichstärke als Anteil der Höhe. */
  weight?: number;
  /** Abstand der Zeichen als Anteil der Höhe. */
  spacing?: number;
  /** Zeilenabstand als Vielfaches der Höhe. Zeilen trennt „\n“. */
  leading?: number;
  align?: "left" | "center" | "right";
  bevel?: number;
};

/** Text in der XY-Ebene, liest sich von +Z. Grundlinie der ersten Zeile bei y = 0. Erhaben aufsetzen oder mit `csg.cut` eingravieren. */
export function text7(text: string, { height, depth = height * 0.12, weight = 0.13, spacing = 0.24, leading = 1.6, align = "center", bevel = Math.min(depth * 0.25, height * 0.02) }: TextOptions): BufferGeometry {
  const s = height / 7, r = (weight * height) / 2, parts: BufferGeometry[] = [];
  text.replace(/[^ß]/g, (c) => c.toUpperCase()).split("\n").forEach((line, row) => {
    let x = 0;
    const glyphs: { shape: InstanceType<typeof CrossSection>; x: number }[] = [];
    for (const char of line) {
      if (char === " ") { x += height * 0.45; continue; }
      const list = strokes(char), all = list.flatMap((k) => k.points), left = Math.min(...all.map((p) => p[0])), right = Math.max(...all.map((p) => p[0]));
      const dots: InstanceType<typeof CrossSection>[] = [];
      for (const { points, closed } of list) for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
        // Ein Strichstück ist die Hülle zweier Kreise: runde Enden und runde Ecken von selbst.
        const a = points[i], b = points[(i + 1) % points.length], disc = (p: V2) => Array.from({ length: 10 }, (_, k): [number, number] => [(p[0] - left) * s + Math.cos((k / 10) * 2 * Math.PI) * r, p[1] * s + Math.sin((k / 10) * 2 * Math.PI) * r]);
        dots.push(CrossSection.hull([disc(a), disc(b)]));
      }
      const shape = CrossSection.union(dots);
      for (const d of dots) d.delete();
      glyphs.push({ shape, x });
      x += (right - left) * s + r * 2 + spacing * height;
    }
    const width = x - spacing * height - r * 2, shift = align === "center" ? -width / 2 : align === "right" ? -width : 0;
    for (const { shape, x: at } of glyphs) {
      const simple = shape.simplify(height * 0.002), pieces = simple.decompose();
      for (const piece of pieces) {
        const rings = piece.toPolygons() as V2[][], outer = rings.find((p) => ringArea(p) > 0)!;
        parts.push(place(extrude({ outline: outer, holes: rings.filter((p) => p !== outer) }, { depth, bevel, segments: 1, rim: 0 }), { at: [at + shift, -row * leading * height, 0] }));
        piece.delete();
      }
      simple.delete(); shape.delete();
    }
  });
  return merge(parts);
}

const ringArea = (p: readonly V2[]) => p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0);
