// Hände in der Form von Vitas neuen, auf seinen Gelenken und kräftiger, dazu bloße Unterarme bis unter den Aufschlag.
import { Matrix4 } from "three";
import { shapeHands } from "../kit/figur/hand.ts";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, mix, smooth, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { armAt, armHold, LOWER, mirrored, PI, SIDES, type Bones, type Turned } from "./body.ts";
import { ROLL } from "./shirt.ts";

/** Seine Hände sind um diesen Faktor größer als Vitas, bei gleichen Gelenken, und im Rücken etwas dicker */
const LONGER = 1.456, THICKER = 1.03;
export function buildHands(source: Source): FreshPart {
  const own = new Matrix4().makeScale(1 / (LONGER * THICKER), 1 / LONGER, 1 / LONGER), inverses = source.inverses.map((m, i) => (/^hand_[lr]$/.test(source.bones[i]!.name) ? own.clone().multiply(m) : m));
  return shapeHands({ ...source, inverses } as never, source.parts.get("haut")! as never) as FreshPart;
}
/** Unterarm: Muskel unter dem Aufschlag, flaches Handgelenk. Er taucht in den Ansatz der Hand ein. */
const deep = keyed([[0.05, 0.0258], [0.085, 0.0262], [0.12, 0.0244], [0.155, 0.0202], [0.178, 0.0176], [LOWER, 0.0156], [LOWER + 0.012, 0.0138]]), broad = keyed([[0.05, 0.0268], [0.085, 0.0268], [0.12, 0.0244], [0.155, 0.0204], [0.178, 0.0182], [LOWER, 0.0162], [LOWER + 0.012, 0.0138]]);
export function buildForearms(paint: RGB, bone: Bones): FreshPart {
  const net = new Net("unterarm", paint), rows = 22, cols = 24, from = ROLL.from + 0.028, to = LOWER + 0.012, held: [Turned, number][] = [];
  for (const side of SIDES) {
    net.grid(cols, rows, mirrored(side, (u, v) => { const s = mix(from, to, v), a = u * PI * 2, c = Math.cos(a), sn = Math.sin(a), { at, out, fore } = armAt(s), r = 1 / Math.hypot(sn / deep(s), c / broad(s)), sinew = 0.0008 * smooth(0.1, 0.15, s) * smooth(LOWER, 0.17, s) * Math.max(0, Math.cos(a - 4.4) ** 9); return at.addScaledVector(fore, c * (r + sinew)).addScaledVector(out, sn * (r + sinew)); }), { closed: true });
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) held.push([side, mix(from, to, j / rows)]);
  }
  return net.part([], (_, k) => armHold(bone, held[k]![0], held[k]![1]));
}
