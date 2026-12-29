// Honors zwei Bücher: abgegriffenes Buchleinen, runde Rücken mit Bünden, Seiten und ein Leseband. Sie liegen aufeinander und quer in der linken
// Hand, die Rücken nach unten. Maße im Raum der linken Hand: Finger nach −y, Handfläche nach +x, Daumen nach +z.
import { Matrix4, type Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { clamp, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { bell } from "./body.ts";

/** Lage des Stapels: unterster Punkt am äußeren Deckel, Neigung gegen die Hand, wie weit die Mitte vor der Hand liegt */
const FOOT = [0.0103, -0.0605] as const, LEAN = 0.166, AHEAD = 0.012;
/** `at`: Abstand vom äußeren Deckel, `up`: Rücken über dem tiefsten Punkt. Das innere Buch ist kleiner und liegt eine Spur schief */
type Book = { at: number; thick: number; tall: number; long: number; up: number; ahead: number; turn: number; bands: readonly number[] };
export const BOOKS: readonly [Book, Book] = [
  { at: 0, thick: 0.0152, tall: 0.112, long: 0.147, up: 0, ahead: 0, turn: 0, bands: [-0.62, -0.24, 0.24, 0.62] },
  { at: 0.0155, thick: 0.0126, tall: 0.1035, long: 0.133, up: 0.0012, ahead: -0.0045, turn: 0.032, bands: [-0.52, 0, 0.52] },
];
/** Ort im Raum der linken Hand: `s` vom äußeren Deckel weg, `h` vom Rücken hinauf, `l` nach vorn */
function placed(b: Book, s: number, h: number, l: number): Vector3 {
  const c = Math.cos(b.turn), q = Math.sin(b.turn), along = l * c - h * q + b.ahead + AHEAD, high = l * q + h * c + b.up + Math.abs(q) * b.long * 0.5, deep = s + b.at;
  return v3(FOOT[0] + deep * Math.cos(LEAN) + high * Math.sin(LEAN), FOOT[1] - deep * Math.sin(LEAN) + high * Math.cos(LEAN), along);
}
/** Abstand eines Punkts im Raum der RECHTEN Hand vom Stapel, innen negativ. Danach schließen sich die Finger */
export function toBooks(p: Vector3): number {
  return Math.min(...BOOKS.map((b) => {
    const x = -p.x - FOOT[0], y = p.y - FOOT[1], deep = x * Math.cos(LEAN) - y * Math.sin(LEAN) - b.at, high = x * Math.sin(LEAN) + y * Math.cos(LEAN) - b.up - Math.abs(Math.sin(b.turn)) * b.long * 0.5, l = p.z - AHEAD - b.ahead, h = high * Math.cos(b.turn) - l * Math.sin(b.turn), along = l * Math.cos(b.turn) + high * Math.sin(b.turn), r = 0.0045;
    const q = [Math.abs(deep - b.thick / 2) - b.thick / 2 + r, Math.abs(h - b.tall / 2) - b.tall / 2 + r, Math.abs(along) - b.long / 2 + r] as const;
    return Math.hypot(...q.map((v) => Math.max(0, v))) + Math.min(0, Math.max(...q)) - r;
  }));
}

const BOARD = 0.0021, LIP = 0.0028, ROUND = 0.0062;
/** Fläche so herum, dass sie nach `out` zeigt */
function facing(at: Surface, out: Vector3): Surface {
  const e = 0.02, n = at(0.5, 0.5 + e).sub(at(0.5, 0.5 - e)).cross(at(0.5 + e, 0.5).sub(at(0.5 - e, 0.5)));
  return n.dot(out) > 0 ? at : (u, v) => at(1 - u, v);
}
type Paint = { cover: RGB; paper: RGB; label: RGB; ribbon: RGB };
function buildOne(b: Book, k: number, cover: Net, paper: Net, { label, ribbon }: { label: Net; ribbon: Net }): void {
  const at = (s: number, h: number, l: number) => placed(b, s, h, l), way = (s: number, h: number, l: number) => at(s, h, l).sub(at(0, 0, 0)), half = b.long / 2, worn = (h: number, l: number) => 0.0004 * noise3(h * 60, l * 45, k * 7);
  // Deckel: Falz am Rücken, Ecken ein wenig rund und gestaucht
  for (const e of [0, 1]) {
    const board: Surface = (u, v) => {
      const h = mix(0.0045, b.tall, 1 - v), l = (u * 2 - 1) * half, near = clamp((h - b.tall + 0.006) / 0.006) * clamp((Math.abs(l) - half + 0.006) / 0.006), groove = 0.0011 * bell(h, 0.0098, 0.0021);
      return at(e ? b.thick - groove + worn(h, l) : groove - worn(h, l), h - 0.0022 * near, l - Math.sign(l) * 0.0022 * near);
    };
    cover.cloth(20, 18, facing(board, way(e ? 1 : -1, 0, 0)), { thick: BOARD, open: "ous" });
  }
  // Rücken: rund, mit Bünden, an den Enden ein Häubchen
  const spine: Surface = (u, v) => { const l = (v * 2 - 1) * half, a = (u * 2 - 1) * Math.PI * 0.5, bump = b.bands.reduce((m, x) => m + bell(l, x * half, 0.0021), 0), cap = 0.0011 * smooth(half - 0.004, half, Math.abs(l)); return at(b.thick / 2 + Math.sin(a) * b.thick * 0.5 * (1 + 0.03 * bump), 0.0062 - Math.cos(a) ** 0.8 * ROUND - (0.0016 * bump - cap) * Math.cos(a), l); };
  cover.cloth(12, 64, facing(spine, way(0, -1, 0)), { thick: 0.0015, open: "ou" });
  // Papierschildchen zwischen zwei Bünden
  const [from, to] = [b.bands.at(-2)! * half + 0.0045, b.bands.at(-1)! * half - 0.0045];
  label.grid(8, 3, facing((u, v) => { const l = mix(from, to, v), a = (u - 0.5) * 1.9; return at(b.thick / 2 + Math.sin(a) * b.thick * 0.512, 0.0062 - Math.cos(a) ** 0.8 * (ROUND + 0.0004), l); }, way(0, -1, 0)));
  // Seiten: vorn gekehlt, an den Schnitten leicht gewellt, weil die Lagen nicht ganz bündig sind
  const inner = b.thick - 2 * BOARD, wave = (s: number) => 0.0004 * Math.sin(s * 2600 + k) + 0.0003 * Math.sin(s * 1100);
  paper.grid(14, 10, facing((u, v) => { const s = u * inner; return at(BOARD + s, b.tall - LIP - 0.0017 * Math.sin(u * Math.PI) + wave(s), (v * 2 - 1) * (half - LIP)); }, way(0, 1, 0)));
  for (const e of [-1, 1]) paper.grid(14, 10, facing((u, v) => { const s = u * inner; return at(BOARD + s, mix(b.tall - LIP - 0.0017 * Math.sin(u * Math.PI), 0.004, v), e * (half - LIP + wave(s + 0.003))); }, way(0, 0, e)));
  if (k) return;
  // Leseband: kommt vorn aus den Seiten und hängt über den Deckel
  const s0 = b.thick * 0.62;
  ribbon.cloth(3, 16, facing((u, v) => { const t = v * 0.05, drop = smooth(0, 0.009, t); return at(s0 + (u - 0.5) * 0.0005 + 0.0016 * Math.sin(v * 5), 0.074 + (u - 0.5) * 0.0052 * (1 - 0.7 * drop) - Math.max(0, t - 0.005) * 0.98, half - LIP + 0.0055 * drop + 0.002 * Math.sin(v * 6) + (u - 0.5) * 0.0052 * drop); }, way(-1, 0, 0.6)), { thick: 0.0006, open: "us" });
}
/** Beide Bücher in der Bindehaltung. Sie hängen ganz am Gelenk des Gegenstands */
export function buildBooks(source: Source, first: Paint, second: Paint): Net[] {
  const hand = new Matrix4().copy(source.inverses[source.bones.findIndex((b) => b.name === "hand_l")]!).invert();
  const nets = [first, second].map((paint, k) => {
    const cover = new Net(k ? "einband2" : "einband", paint.cover), paper = new Net(k ? "seiten2" : "seiten", paint.paper), label = new Net(k ? "schild2" : "schild", paint.label), ribbon = new Net("leseband", paint.ribbon);
    buildOne(BOOKS[k]!, k, cover, paper, { label, ribbon });
    return k ? [cover, paper, label] : [cover, paper, label, ribbon];
  }).flat(), p = v3(0, 0, 0);
  for (const net of nets) for (let i = 0; i < net.position.length; i += 3) { p.fromArray(net.position, i).applyMatrix4(hand).toArray(net.position, i); p.fromArray(net.normal, i).transformDirection(hand).toArray(net.normal, i); }
  return nets;
}
