// Haar der Tischgesellschaft als Netz aus Strähnen: Jede läuft vom Knoten über den Kopf bis zum Haaransatz. Die Fasern liegen in der UV entlang
// der Strähne, das Material zeichnet sie. So bleibt der Umriss glatt, und die Kante über Stirn und Schläfe ist klar.
import type { BufferGeometry } from "three";
import type { Shape } from "../kit/shapes.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { crown, face, KNOT, parting } from "./head.ts";

export type HairOptions = { /** Strähnen rund um den Knoten */ strands: number; /** Stützstellen je Strähne */ rows: number; /** Winkel am Knoten, ab dem gebaut wird (Grad). Ein flaches Bild braucht nur das Haar über der Stirn. */ from?: number; /** Teilung des Knotens, ohne Angabe fehlt er */ knot?: readonly [around: number, rows: number] };
const CENTER: V3 = [0, 0.022, -0.028], LEAN = Math.atan2(KNOT[1] - CENTER[1], CENTER[2] - KNOT[2]), FIBER = 2.4;
const chance = (i: number) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** Richtung vom Kopfinneren aus: `polar` ab dem Knoten, `turn` rund um ihn, 0 oben */
function toward(polar: number, turn: number): V3 {
  const side = Math.sin(polar) * Math.sin(turn), up = Math.sin(polar) * Math.cos(turn), back = Math.cos(polar);
  return [side, up * Math.cos(LEAN) + back * Math.sin(LEAN), -back * Math.cos(LEAN) + up * Math.sin(LEAN)];
}
const along = (d: V3, r: number): V3 => [CENTER[0] + d[0] * r, CENTER[1] + d[1] * r, CENTER[2] + d[2] * r];
/** Abstand der Oberfläche von der Mitte */
function reach(shape: Shape, d: V3): number {
  let low = 0.03, high = 0.2;
  for (let i = 0; i < 18; i++) { const mid = (low + high) / 2; if (shape(...along(d, mid)) < 0) low = mid; else high = mid; }
  return low;
}
/** Wo jede Strähne endet: an der Haarkante, am Ohr oder im Nacken. Nachbarn weichen nur wenig voneinander ab, sonst risse der Ansatz auf. */
function ends(kit: Kit, cap: Shape, turns: readonly number[]): number[] {
  const skin = kit.sculpt.join(face(kit)), edge = parting(kit), raw = turns.map((turn) => {
    for (let polar = 0.5; polar < 2.84; polar += 0.02) { const d = toward(polar, turn), p = along(d, reach(cap, d)); if (edge(...p) < 0 || skin(...p) < 0.0008) return polar; }
    return 2.84;
  });
  const far = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  return turns.map((turn) => Math.min(...raw.map((end, k) => end + 2.6 * far(turn, turns[k]!))));
}
/** Netz über einem Gitter, das in `i` geschlossen ist. `fiber` gibt die UV in Metern: entlang der Strähne und quer dazu. */
function wrap(n: number, rows: number, at: (i: number, j: number) => V3, fiber: (i: number, j: number) => [number, number]): BufferGeometry {
  const points: number[] = [], index: number[] = [], uv: number[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) points.push(...at(i, j));
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n; i++) for (const [a, b] of [[i, j], [i + 1, j + 1], [i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]] as const) { index.push(b * n + (a % n)); uv.push(...fiber(a, b)); }
  return finish({ points, index, uv }, { crease: 60 });
}
function strands(kit: Kit, { strands: count, rows, from = 15 }: HairOptions): BufferGeometry {
  const cap = crown(kit), n = count * 2, start = (from * Math.PI) / 180;
  // Ungleich breite Strähnen, jede steigt flach an und fällt zur nächsten hin ab
  const wide = Array.from({ length: count }, (_, i) => 0.65 + 0.7 * chance(i)), all = wide.reduce((a, b) => a + b, 0), turns: number[] = [];
  let sum = 0;
  for (const [i, w] of wide.entries()) { turns.push((sum / all) * 2 * Math.PI, ((sum + w * (0.55 + 0.25 * chance(i + 50))) / all) * 2 * Math.PI); sum += w; }
  const end = ends(kit, cap, turns), last = rows - 3;
  const g = wrap(n, rows, (i, j) => {
    const t = Math.min(1, j / last), polar = Math.max(start, start + (end[i]! - start) * t + (j > last ? 0.012 : 0)), d = toward(polar, turns[i]!);
    // Rund um den Knoten liegt das Haar tiefer, so setzt er sich ab. Am Ansatz schlägt die Kante nach innen um.
    const dip = 0.0055 * Math.exp(-(((polar - 0.44) / 0.13) ** 2)), lift = (i % 2 ? 1 : 0) * (0.0003 + 0.0006 * chance(i + 9)) * Math.min(1, Math.sin(polar) * 1.4) * (1 - 0.5 * t * t);
    return along(d, reach(cap, d) - dip + lift - (j > last ? [0.0016, 0.0075][j - last - 1]! : 0));
  }, (i, j) => [(j / last) * 0.24 * FIBER + chance(Math.floor((i % n) / 2)) * 3, (i / n) * 0.55 * FIBER]);
  const strand = (p: V3) => { const y = p[1] - CENTER[1], z = p[2] - CENTER[2], up = y * Math.cos(LEAN) + z * Math.sin(LEAN), turn = Math.atan2(p[0], up); return chance(Math.floor(((turn / (2 * Math.PI) + 1) % 1) * count) + 80); };
  return kit.paint(kit.paint(g, { tone: -1, dirt: 0.75 }), { tone: -0.6, dirt: 0.5, where: strand });
}
/** Der Knoten: eine Flechte, einmal um sich selbst gelegt */
function coil(kit: Kit, [around, rows]: readonly [number, number]): BufferGeometry {
  const g = wrap(around, rows, (i, j) => {
    const a = (i / around) * 2 * Math.PI, t = j / (rows - 1), b = t * Math.PI * 0.8, out = Math.sin(b), u = out * 1.7 + a / (2 * Math.PI), groove = Math.abs(u - Math.round(u)) * 2;
    const r = 1 - 0.1 * (1 - groove) ** 2 * (b < 2 ? Math.min(1, t * 4) : 0);
    return [KNOT[0] + Math.sin(a) * out * 0.047 * r, KNOT[1] + Math.cos(a) * out * 0.045 * r, KNOT[2] - Math.cos(b) * 0.03 * r];
  }, (i, j) => [(i / around) * 0.28 * FIBER, (j / rows) * 0.09 * FIBER]);
  return kit.paint(g, { tone: -0.9, dirt: 0.6 });
}
export function combed(kit: Kit, options: HairOptions): BufferGeometry {
  const g = strands(kit, options);
  return options.knot ? kit.merge(g, coil(kit, options.knot)) : g;
}
