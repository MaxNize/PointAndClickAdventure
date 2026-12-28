// Ärmel: in das Armloch eingesetzt, oben ruhig, an Achsel und Ellbogen Falten vom Zug, unten ein schlichter Saum.
import type { Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import type { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type Surface } from "../kit/figur/shape.ts";
import { armhole, folds, groove, mirrored, onTrunk, pipe, RAD } from "./cut.ts";
import type { Sewing } from "./sewing.ts";

type Side = "l" | "r";
/** Halbmesser entlang des Arms, 0 Schulter, 1 Ellbogen, 2 Handgelenk. Schmal, damit am Körper Luft bleibt. */
const round = keyed([[0, 0.0395], [0.3, 0.039], [0.7, 0.0372], [1, 0.0376], [1.3, 0.0362], [1.6, 0.0345], [1.95, 0.0338]]);
export const END = 1.955;
/** Mitte des Arms und die Achsen quer dazu: `x` außen, `z` vorn */
export type Arm = { at(t: number): Vector3; x: Vector3; z(t: number): Vector3 };
export function armOf(source: Source): Arm {
  const p = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0)), a = p("upperarm_r"), e = p("forearm_r"), h = p("hand_r"), up = e.clone().sub(a).normalize(), low = h.clone().sub(e).normalize();
  const along = (t: number) => up.clone().lerp(low, smooth(0.75, 1.25, t)).normalize(), x = v3(1, 0, 0);
  // Um den Ellbogen herum läuft die Mitte im Bogen
  const at = (t: number) => { const sharp = t < 1 ? a.clone().lerp(e, t) : e.clone().lerp(h, t - 1), d = Math.max(0, 1 - Math.abs(t - 1) / 0.25); return sharp.addScaledVector(a.clone().lerp(h, 0.5).sub(e), 0.06 * d * d); };
  return { at, x: x.addScaledVector(up, -up.x).normalize(), z: (t) => along(t).cross(x).normalize() };
}
/** Punkt am Ärmel: `turn` um den Arm (0 vorn, 90 Grad außen), `t` entlang, `lift` nach außen */
export function around(arm: Arm, side: Side, turn: number, t: number, lift = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), own = side === "l" ? 5 : 0, wild = noise3(s * 1.9 + own, t * 4.4, c * 1.9), inner = Math.max(0, -s);
  // Beuge: drei Stauchfalten vorn, die nach außen und hinten auslaufen. Hinten am Ellbogen Reserve, damit er beim Beugen nicht einfällt.
  const front = Math.max(0, Math.cos(turn + 0.45)) ** 1.2, crush = 0.0062 * front * Math.exp(-(((t - 1.02) / 0.2) ** 2)) * Math.cos((t - 1) * 28 + 0.7 * s + 0.5 * wild), bulge = 0.0045 * Math.exp(-(((t - 1) / 0.16) ** 2)) * Math.max(0, -c);
  // Vom Ellbogen zum Saum eine lange Zugfalte, die sich um den Arm legt, darüber dem Saum ein leichter Stau
  const long = 0.0046 * smooth(1.12, 1.4, t) * smooth(1.93, 1.75, t) * (pipe((turn * 1.5 + (t - 1.5) * 2.1 + own + wild * 0.4) / Math.PI) - 0.05), stack = 0.0026 * Math.exp(-(((t - 1.76) / 0.09) ** 2)) * Math.cos((t - 1.76) * 46 + 2.3 * s + own + wild) * (0.2 + 0.8 * Math.max(0, c + 0.4 * s));
  const drape = 0.0036 * smooth(0.3, 0.55, t) * smooth(1.0, 0.78, t) * Math.cos(turn * 2 + t * 6.5 + own + wild), pull = 0.0042 * inner * Math.exp(-(((t - 0.4) / 0.2) ** 2)) * Math.cos(t * 26 + 1.6 * c);
  const r = round(t) - 0.0055 * inner ** 1.5 * smooth(1.1, 0.5, t) + crush + bulge + long + stack + drape + pull + 0.0009 * wild + lift, x = arm.x, z = arm.z(t);
  return arm.at(t).addScaledVector(x, s * r).addScaledVector(z, c * r);
}
/** Bis hierher läuft die Kugel des Ärmels, dann der Arm */
const HEAD = 0.42, TUCK = 0.045, /** So hoch liegt sie auf, in Metern */ LAP = 0.0013;
function sleeveAt(arm: Arm, side: Side): Surface {
  return (u, v) => {
    // Die Naht liegt wie eine Kappnaht auf dem Rumpf, damit sie in keiner Haltung aufklafft
    const turn = u * Math.PI * 2, hidden = Math.max(0, TUCK - v) / TUCK, t = (Math.max(0, v - TUCK) / (1 - TUCK)) * END;
    if (hidden) { const p = armhole(u), under = smooth(0, 0.6, -Math.sin(turn)); p.addScaledVector(v3(0.05, 1.286, p.z).sub(p).normalize().lerp(v3(-0.3, -0.85, 0.5 * Math.cos(turn)), under).normalize(), mix(0.007, 0.012, under) * hidden); const out = onTrunk(p); return onTrunk(p, folds(Math.atan2(out.x, out.z) / RAD, out.y, "over") + LAP - (LAP + 0.0022) * smooth(0.45, 1, hidden)); }
    if (t >= HEAD) return around(arm, side, turn, t);
    // Vom Armloch im Bogen über die Schulter
    const k = t / HEAD, out = 0.5 + 0.5 * Math.sin(turn), from = armhole(u), to = around(arm, side, turn, HEAD), next = around(arm, side, turn, HEAD + 0.02);
    const leave = v3(0.3, -1, 0).lerp(v3(1, -0.7, 0), smooth(0.1, 0.95, out)).normalize().multiplyScalar(mix(0.03, 0.058, out)), arrive = next.sub(to).normalize().multiplyScalar(mix(0.036, 0.068, out)), k2 = k * k, k3 = k2 * k;
    const p = from.clone().multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(leave, k3 - 2 * k2 + k).addScaledVector(to, 3 * k2 - 2 * k3).addScaledVector(arrive, k3 - k2);
    // Naht: Der Ärmel steht einen Hauch über dem Rumpf
    return p.addScaledVector(p.clone().sub(v3(0.065, 1.267, -0.002)).normalize(), LAP * smooth(0.5, 0.15, k));
  };
}
/**
 * Zwickel: ein kurzes Rohr innen im Ärmel, das ein Stück in den Rumpf reicht. Geht der Arm hoch, öffnet sich die Achsel, und dahinter liegt
 * dann dunkler Stoff statt des Raums. `v` 0 im Rumpf, 1 im Ärmel.
 */
function gusset(at: Surface): Surface {
  const middle = (v: number) => Array.from({ length: 12 }, (_, i) => at(i / 12, v)).reduce((sum, p) => sum.add(p), v3(0, 0, 0)).divideScalar(12), into = v3(-0.012, -0.004, 0);
  return (u, v) => { const w = TUCK + 0.2 * Math.max(0, v - 0.25) / 0.75, p = at(u, w), c = middle(w); return p.addScaledVector(c.sub(p).normalize(), 0.0035).addScaledVector(into, Math.max(0, 0.25 - v) / 0.25); };
}
/** Am Armloch sind die Fäden vorn, außen und in der Achsel verschieden lang. Jede Spalte misst deshalb ihre eigene Länge vom Saum her. */
function evenWeave(net: Net, from: number, cols: number): void {
  const at = (i: number) => v3(net.position[i * 3]!, net.position[i * 3 + 1]!, net.position[i * 3 + 2]!), rows = (net.count - from) / cols;
  for (let c = 0; c < cols; c++) for (let j = rows - 2, long = 0; j >= 0; j--) { const i = from + j * cols + c; long -= at(i).distanceTo(at(i + cols)); net.uv[i * 2 + 1] = net.uv[(from + (rows - 1) * cols + c) * 2 + 1]! + long; }
}

export function buildSleeves(source: Source, { cloth, lining, start }: Sewing): void {
  const arm = armOf(source), COLS = 48, ROWS = 84;
  start("sleeve");
  for (const side of ["r", "l"] as const) {
    const hand = (at: Surface): Surface => (side === "r" ? at : mirrored(at)), smoothArm = sleeveAt(arm, side), from = cloth.count;
    // Saum: umgeschlagen, mit Steppnaht 2 cm darüber. Die letzten Zeilen laufen innen zurück, dann beginnt das dunkle Futter und geht ohne Kante in den Boden über.
    const TURN = [[1, -0.0011, 0.0009], [0.996, -0.0024, 0], [0.985, -0.0025, 0]] as const, LINED = [[0.99, -0.0022], [0.95, -0.0024], [0.9, -0.003]] as const;
    cloth.grid(COLS, ROWS + TURN.length, hand((u, v) => {
      const j = Math.round(v * (ROWS + TURN.length)), a = u * Math.PI * 2, w = Math.min(1, j / ROWS), t = (Math.max(0, w - TUCK) / (1 - TUCK)) * END;
      if (j > ROWS) { const [back, lift, down] = TURN[j - ROWS - 1]!; return around(arm, side, a, END * back + down, lift); }
      return t > 1.7 ? around(arm, side, a, t, (groove((END - t) * 0.212 - 0.021) + 0.0006 * smooth(0.0225, 0.0195, (END - t) * 0.212)) * 0.9) : smoothArm(u, w);
    }), { closed: true });
    evenWeave(cloth, from, COLS + 1);
    lining.grid(24, 8, hand(gusset(smoothArm)), { closed: true });
    // Beim Winken sieht man in der Achsel von hinten auf den untergeschlagenen Rand
    lining.grid(16, 4, hand((a, b) => { const u = mix(0.5, 1, a), v = mix(0, TUCK + 0.03, b), p = smoothArm(u, v); return p.addScaledVector(armhole(u).lerp(v3(0.085, 1.286, 0), 0.4).sub(p).normalize(), 0.0009); }), { flip: true });
    // Boden im Ärmel. Er endet erst im Inneren des Handgelenks: Dreht sich die Hand, bliebe sonst neben ihr ein Spalt, durch den man in den Raum sieht.
    const wrist = (u: number, t: number) => { const a = u * Math.PI * 2; return arm.at(t).addScaledVector(arm.x, Math.sin(a) * 0.0002).addScaledVector(arm.z(t), Math.cos(a) * 0.0002); };
    lining.grid(24, 5, hand((u, v) => { const j = Math.round(v * 5), row = LINED[j]; return row ? around(arm, side, u * Math.PI * 2, END * row[0], row[1]) : around(arm, side, u * Math.PI * 2, 1.73, -0.0032).lerp(wrist(u, 1.69), (j - 2) / 3); }), { closed: true, flip: false });
  }
}
