// Verdeckung auf dem Stoff des Prüfers. Gerechnet wird sie von kit/import/occlusion.ts, hier wird sie für Tuch brauchbar: weich über die
// Fläche verteilt, nirgends ganz schwarz und am Unterarm so, wie er im Spiel wirklich steht.
import type { Kept } from "../kit/import/occlusion.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";
import type { FreshPart } from "../kit/figur/shape.ts";

/** Weicher Stoff und seine dunkelste Stelle. Unter Knopf und Hutband liegt ein Punkt ganz im Dunkeln, nach dem Kürzen zöge er schwarze Zacken über die Fläche. */
const CLOTH: Readonly<Record<string, number>> = { robe: 0, aufschlag: 0, manschette: 0, schaerpe: 0.3, hemd: 0.35, hut: 0.86 };
/** Teile, die am Unterarm hängen, und so viel vom Himmel nimmt ihnen dort der Körper */
const ON_ARM = new Set(["robe", "aufschlag", "manschette"]), UNDER_HEAD = 0.55;
/** So oft nimmt jeder Punkt das Mittel seiner Nachbarn an, bei 2 bis 4 mm Abstand rund 1 cm weit. Die Täler der Falten sind breiter und bleiben. */
const ROUNDS = 12;

/** Gleicher Ort, gleicher Wert: An einer Naht liegen Punkte doppelt. Nachbarn sind alle, mit denen ein Dreieck sie verbindet. */
function softened({ position, index }: SourcePart, open: Float32Array): Float32Array {
  const places = new Map<string, number>(), at = Array.from(open, (_, i) => { const key = [0, 1, 2].map((k) => Math.round(position[i * 3 + k]! * 2e4)).join(); return places.get(key) ?? (places.set(key, places.size), places.size - 1); });
  const near = Array.from({ length: places.size }, () => new Set<number>());
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) { const p = at[index[t + a]!]!, q = at[index[t + b]!]!; if (p !== q) { near[p]!.add(q); near[q]!.add(p); } }
  let now = new Float32Array(places.size); const count = new Float32Array(places.size);
  at.forEach((p, i) => { now[p]! += open[i]!; count[p]!++; });
  now = now.map((v, p) => v / count[p]!);
  for (let r = 0; r < ROUNDS; r++) now = now.map((v, p) => { const list = near[p]!; if (!list.size) return v; let sum = 0; for (const q of list) sum += now[q]!; return 0.5 * v + (0.5 * sum) / list.size; });
  return Float32Array.from(at, (p) => now[p]!);
}

/**
 * Gerechnet wird in der Bindehaltung: Dort hängen die Arme frei. Im Spiel hält er sie fast immer waagerecht vor sich, unter Kopf, Hut und
 * Brust. Ohne diesen Abzug lägen die Unterarme im vollen Licht von oben und sähen neben dem Talar wie ein anderer Stoff aus.
 */
export function clothShade(source: Source, plain: (s: Kept) => Float32Array): (s: Kept) => Float32Array {
  const forearm = new Set(source.bones.flatMap((b, i) => (/^(forearm|hand)_[lr]$/.test(b.name) ? [i] : []))), done = new Map<SourcePart, Float32Array>();
  const whole = (part: SourcePart): Float32Array => {
    const known = done.get(part);
    if (known) return known;
    const { name, joint, weight, position } = part, least = CLOTH[name]!, all = plain({ part, keep: Uint32Array.from({ length: position.length / 3 }, (_, i) => i) });
    const out = softened(part, all.map((a) => Math.max(a, least)));
    if (ON_ARM.has(name)) for (let i = 0; i < out.length; i++) { let bent = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (forearm.has(joint[k]!)) bent += weight[k]!; out[i]! *= 1 - UNDER_HEAD * bent; }
    // Die vordere Kante des Schoßes steht steil zum Licht und perlte im Foyer. Dort weniger Glanz, der Saum bleibt.
    const { second } = part as Partial<FreshPart>;
    if (name === "robe" && second) for (let i = 0; i < out.length; i++) { const y = position[i * 3 + 1]!; if (y > 0.2 && y < 1.12) out[i]! *= 1 - 0.75 * Math.min(1, second[i * 2]! / 0.7); }
    done.set(part, out);
    return out;
  };
  /** Ärmelfutter: Tief im Ärmel liegt es im Dunkeln. Gerechnet wird mit freiem Arm, sonst leuchtete sein Rand im Aufschlag. */
  const inSleeve = ({ part, keep }: Kept): Float32Array => plain({ part, keep }).map((a, i) => { let bent = 0; for (let k = keep[i]! * 4; k < keep[i]! * 4 + 4; k++) if (forearm.has(part.joint[k]!)) bent += part.weight[k]!; return a * (1 - 0.95 * bent); });
  return (s) => (s.part.name === "futter" ? inSleeve(s) : s.part.name in CLOTH ? Float32Array.from(s.keep, (v) => whole(s.part)[v]!) : plain(s));
}
