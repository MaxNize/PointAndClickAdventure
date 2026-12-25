// Langes Haar, das weich fällt: mehrere Schwungketten rund um den Kopf und Gewichte, die von Glied zu Glied gleichmäßig wechseln.
// Zwei Regeln verhindern den Knick: Jeder Punkt wechselt über ein ganzes Glied hinweg vom einen Gelenk zum nächsten, so wird aus
// der eckigen Kette ein Bogen. Und kein Stück einer Strähne hängt an der Brust: Zwischen zwei freien Stücken bricht sie sonst um.
// Auf Schulter und Rücken legen das Haar die Kapseln in world3d/figuren/<id>.json. Anleitung: docs/figuren-neuer-stil.md, „Langes Haar“.
import { Bone, Matrix4, Vector3 } from "three";
import { fail, type Source } from "../import/read.ts";
import { smooth } from "./shape.ts";

/** Eine Kette: Winkel um den Kopf, Punkte vom Ansatz bis zur Spitze in der Bindehaltung, von oben nach unten. `alone`: mischt sich mit keinem Nachbarn */
export type HairChain = { turn: number; points: readonly Vector3[]; alone?: boolean };
/** So hoch über dem Ansatz beginnt das Haar, dem ersten Glied zu folgen, in Metern */
const ABOVE = 0.03;
/** So schmal ist der Streifen zwischen zwei Ketten, in dem Strähnen beiden folgen. Fällt eine über die Schulter und bleibt die andere auf dem Rücken, teilt sich das Haar dort, statt durch die Schulter zu hängen */
const PART = 0.25;
const nameOf = (chain: number, link: number): string => `hair_${chain}_${link}`;

/** Quelle mit den Ketten als Gelenke `hair_<Kette>_<Glied>` am Kopf. Die der Lieferung rücken an ihren neuen Platz, die übrigen kommen dazu. Vor den neuen Teilen aufrufen. */
export function withHairChains<N extends string>(source: Source<N>, chains: readonly HairChain[]): Source<N> {
  const bones = [...source.bones], inverses = [...source.inverses], head = bones.find((b) => b.name === "head") ?? fail("figure.skin-mismatch", "Gelenk „head“ fehlt");
  const spare = new Set(bones.filter((b) => /^hair_\d+_\d+$/.test(b.name)).map((b) => b.name));
  source.root.updateMatrixWorld(true);
  const seat = head.getWorldPosition(new Vector3());
  chains.forEach(({ points }, c) => {
    let parent = head, at = seat;
    points.slice(0, -1).forEach((p, k) => {
      const name = nameOf(c, k), known = bones.findIndex((b) => b.name === name), bone = known < 0 ? new Bone() : bones[known]!, inverse = new Matrix4().makeTranslation(-p.x, -p.y, -p.z);
      bone.name = name; bone.position.copy(p).sub(at); delete bone.userData.tip;
      if (known < 0) { bones.push(bone); inverses.push(inverse); } else inverses[known] = inverse;
      parent.add(bone); spare.delete(name); parent = bone; at = p;
    });
    parent.userData.tip = points.at(-1)!.clone().sub(at).toArray();
  });
  if (spare.size) fail("figure.skin-mismatch", `Das Haar der Lieferung hat Gelenke, die keine Kette nutzt: ${[...spare].join(", ")}`);
  return { ...source, bones, inverses };
}

/** Wie eine Strähne an den Ketten hängt */
export type Hanging = { /** Winkel, in dem sie fällt */ fall: number; /** Verschiebung in Metern: Wer früher dran ist, biegt sich höher */ early: number };
type Weights = [bone: number, weight: number][];

/** Anteile der Ketten an einer Strähne in diesem Winkel, höchstens zwei, zusammen 1 */
function near(chains: readonly HairChain[], fall: number): [chain: number, share: number][] {
  const far = (a: number) => Math.abs(Math.atan2(Math.sin(a - fall), Math.cos(a - fall))), [first, second] = chains.map(({ turn, alone }, i) => ({ i, alone, d: far(turn) })).sort((a, b) => a.d - b.d) as [{ i: number; alone?: boolean; d: number }, { i: number; alone?: boolean; d: number } | undefined];
  if (first.alone || !second || second.alone) return [[first.i, 1]];
  // Liegt sie außerhalb der beiden, gehört sie ganz der nächsten
  const gap = Math.abs(Math.atan2(Math.sin(chains[first.i]!.turn - chains[second.i]!.turn), Math.cos(chains[first.i]!.turn - chains[second.i]!.turn))), share = smooth(0.5 - PART, 0.5 + PART, (gap + second.d - first.d) / (2 * gap));
  return [[first.i, share], [second.i, 1 - share]];
}

/**
 * Gewichte eines Punkts. Jedes Glied wirkt in seiner Mitte allein und bis zur Mitte der Nachbarn immer weniger: Die Strähne folgt dann
 * nicht der Kette, sondern der glatten Kurve hindurch (quadratischer B-Spline).
 */
export function hairSkin(chains: readonly HairChain[], bone: (name: string) => number): (p: Vector3, lock: Hanging) => Weights {
  const head = bone("head"), sets = chains.map(({ points }, c) => {
    const y = points.map((p) => p.y);
    return { middles: [y[0]! + ABOVE, ...y.slice(1).map((v, k) => (v + y[k]!) / 2)], joints: [head, ...y.slice(1).map((_, k) => bone(nameOf(c, k)))] };
  }), known = new Map<number, [number, number][]>();
  return (p, { fall, early }) => {
    const shares = known.get(fall) ?? known.set(fall, near(chains, fall)).get(fall)!, y = p.y - early, out: Weights = [];
    for (const [c, share] of shares) {
      const { middles, joints } = sets[c]!, k = middles.findIndex((m) => m <= y);
      if (k === 0) out.push([head, share]);
      else if (k < 0) out.push([joints.at(-1)!, share]);
      else { const low = middles[k]!, t = (middles[k - 1]! - y) / (middles[k - 1]! - low); out.push([joints[k - 1]!, share * (1 - t)], [joints[k]!, share * t]); }
    }
    return out;
  };
}
