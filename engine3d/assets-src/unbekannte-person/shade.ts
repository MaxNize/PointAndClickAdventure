// Was dunkler Stoff vom Licht braucht: weich verteilte Verdeckung und vorn am Mantel deutlichere Längsfalten.
import type { Kept } from "../kit/import/occlusion.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { keyed, smooth, v3, type FreshPart } from "../kit/figur/shape.ts";
import { outward, RAD, trunk } from "./cut.ts";

/**
 * Je Teil die dunkelste Stelle und wie oft jeder Punkt das Mittel seiner Nachbarn annimmt. Unter Kapuze, Leiste und Abzeichen liegt ein Punkt
 * ganz im Dunkeln, nach dem Kürzen zöge er schwarze Zacken über die Fläche. Zwölfmal reicht bei 2 bis 4 mm Abstand rund 1 cm weit, die Falten
 * sind breiter und bleiben. Im Haar füllt das nur die schwarzen Punkte, wo eine Strähne unter der anderen beginnt.
 */
const SOFT: Readonly<Record<string, { least: number; rounds: number }>> = { mantel: { least: 0.3, rounds: 12 }, hose: { least: 0.3, rounds: 12 }, haar: { least: 0.42, rounds: 1 } };

/** Der Hinterkopf neigt sich zum Boden und bekommt kaum Licht. Dort verdecken sich die Strähnen nur halb so stark, sonst bliebe eine schwarze Fläche. */
function lighterNape({ position }: SourcePart, open: Float32Array): Float32Array {
  return open.map((a, i) => { const y = position[i * 3 + 1]!, z = position[i * 3 + 2]!, share = smooth(-0.015, -0.055, z) * smooth(1.57, 1.51, y); return a + 0.55 * share * (1 - a); });
}
/** Gleicher Ort, gleicher Wert: An einer Naht liegen Punkte doppelt. Nachbarn sind alle, mit denen ein Dreieck sie verbindet. */
function softened({ position, index }: SourcePart, open: Float32Array, rounds: number): Float32Array {
  const places = new Map<string, number>(), at = Array.from(open, (_, i) => { const key = [0, 1, 2].map((k) => Math.round(position[i * 3 + k]! * 2e4)).join(); return places.get(key) ?? (places.set(key, places.size), places.size - 1); });
  const near = Array.from({ length: places.size }, () => new Set<number>()), count = new Float32Array(places.size);
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const p = at[index[t + a]!]!, q = at[index[t + b]!]!; if (p !== q) { near[p]!.add(q); near[q]!.add(p); } }
  let now = new Float32Array(places.size);
  at.forEach((p, i) => { now[p]! += open[i]!; count[p]!++; });
  now = now.map((v, p) => v / count[p]!);
  for (let r = 0; r < rounds; r++) now = now.map((v, p) => { let sum = 0; for (const q of near[p]!) sum += now[q]!; return near[p]!.size ? 0.5 * v + (0.5 * sum) / near[p]!.size : v; });
  return Float32Array.from(at, (p) => now[p]!);
}
/** Unten an den Seiten fängt der Schoß im Foyer viel Gegenlicht. Etwas mehr Verdeckung dämpft es, die Form bleibt. */
function dampedHem({ position }: SourcePart, open: Float32Array): Float32Array {
  return open.map((a, i) => { const y = position[i * 3 + 1]!, turn = Math.abs(Math.atan2(position[i * 3]!, position[i * 3 + 2]!)) / RAD; return a * (1 - 0.2 * smooth(0.9, 0.6, y) * smooth(22, 45, turn) * smooth(135, 105, turn)); });
}
export function softShade(plain: (s: Kept) => Float32Array): (s: Kept) => Float32Array {
  const done = new Map<SourcePart, Float32Array>();
  const whole = (part: SourcePart): Float32Array => {
    const { least, rounds } = SOFT[part.name]!, known = done.get(part);
    if (known) return known;
    const open = plain({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), all = softened(part, (part.name === "haar" ? lighterNape(part, open) : open).map((a) => Math.max(a, least)), rounds);
    const last = part.name === "mantel" ? dampedHem(part, all) : all;
    done.set(part, last);
    return last;
  };
  return (s) => (s.part.name in SOFT ? Float32Array.from(s.keep, (v) => whole(s.part)[v]!) : plain(s));
}

/** Um so viel stärker neigen sich die Normalen: an der Taille, wo die Falten flach beginnen, deutlich, zum Saum hin immer weniger, dort sind sie tief genug. */
const more = keyed([[0.44, 0.35], [0.6, 0.55], [0.8, 0.95], [0.95, 1.1], [1.2, 1.1]]);
/**
 * Das Licht der Räume kommt von hinten oben, die Mitte vorn sieht es kaum. Dort neigen sich die Normalen an den Flanken der langen Falten
 * stärker, als der Stoff steht: So fangen sie dieses Licht, und der Umriss bleibt ruhig.
 */
export function drawnFolds(part: FreshPart): FreshPart {
  const normal = part.normal.slice(), p = v3(0, 0, 0), n = v3(0, 0, 0);
  for (let i = 0; i < normal.length; i += 3) {
    p.fromArray(part.position, i); n.fromArray(normal, i);
    const share = smooth(1.17, 1.0, p.y) * smooth(78, 52, Math.abs(Math.atan2(p.x, p.z)) / RAD);
    if (!share || trunk(p) > 0.03) continue;
    // Nur was nach außen zeigt: Kanten und Innenseiten bleiben, wie sie sind
    const flat = outward(p), out = n.dot(flat), tilt = n.clone().addScaledVector(flat, -out);
    n.addScaledVector(tilt.setY(0), more(p.y) * share * smooth(0.4, 0.7, out)).normalize().toArray(normal, i);
  }
  return { ...part, normal };
}
