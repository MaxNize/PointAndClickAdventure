// Ärmel des Talars: in das Armloch eingesetzt, oben straff, in der Beuge gestaucht, unten weit und schwer. Der Unterarm liegt im Spiel
// fast immer waagerecht, deshalb hängt der Stoff dort zu der Seite durch, die dann unten ist. Dazu Aufschlag und Hemdmanschette.
import type { Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import type { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, wrap, type Surface } from "../kit/figur/shape.ts";
import { armhole, bodiceFolds, groove, mirrored, onTrunk, pipe } from "./cut.ts";
import type { Sewing } from "./sewing.ts";

export type Side = "l" | "r";
/** Richtung, in die der Ärmel am Unterarm durchhängt: Winkel um den Arm, 0 vorn, 90 Grad außen */
const HANGS: Readonly<Record<Side, number>> = { r: 3.95, l: 3.05 };
/** Halbmesser entlang des Arms, 0 Schulter, 1 Ellbogen, 2 Handgelenk */
const round = keyed([[0, 0.0435], [0.35, 0.0435], [0.7, 0.0425], [1, 0.0445], [1.3, 0.0455], [1.7, 0.0475], [1.95, 0.0485]]), hang = keyed([[1.0, 0], [1.35, 0.0055], [1.7, 0.013], [1.95, 0.019]]);
export const CUFF = { from: 1.765, to: 1.905 } as const;
/** Abstand des Futters vom Ärmel: Es liegt innen, bis der Ärmel endet, und schließt dann an die Innenseite des Aufschlags an */
const INNER = keyed([[1.45, -0.0022], [1.892, -0.0022], [1.905, -0.0008], [1.909, 0.0003], [1.9165, 0.0014]]);
/** Bis hierher reicht die Hemdmanschette. Links liegt die Kante des Klemmbretts davor, dort ist sie 4 mm kürzer. */
const WRIST: Readonly<Record<Side, number>> = { r: 1.955, l: 1.936 };

/** Mitte des Arms und die Achsen quer dazu: `x` außen, `z` vorn */
export type Arm = { at(t: number): Vector3; x: Vector3; z(t: number): Vector3; along(t: number): Vector3 };
export function armOf(source: Source): Arm {
  const p = (name: string) => source.bones.find((b) => b.name === name)!.getWorldPosition(v3(0, 0, 0)), a = p("upperarm_r"), e = p("forearm_r"), h = p("hand_r"), up = e.clone().sub(a).normalize(), low = h.clone().sub(e).normalize();
  const along = (t: number) => up.clone().lerp(low, smooth(0.75, 1.25, t)).normalize(), x = v3(1, 0, 0);
  // Um den Ellbogen herum läuft die Mitte im Bogen
  const at = (t: number) => { const sharp = t < 1 ? a.clone().lerp(e, t) : e.clone().lerp(h, t - 1), d = Math.max(0, 1 - Math.abs(t - 1) / 0.25); return sharp.addScaledVector(a.clone().lerp(h, 0.5).sub(e), 0.06 * d * d); };
  return { at, along, x: x.addScaledVector(up, -up.x).normalize(), z: (t) => along(t).cross(x).normalize() };
}
/** Punkt am Ärmel: `turn` um den Arm, `t` entlang, `lift` nach außen */
function around(arm: Arm, side: Side, turn: number, t: number, lift = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), off = wrap(turn - HANGS[side]), down = Math.max(0, Math.cos(off)) ** 1.4, flat = 0.0115 * Math.max(0, -s) ** 1.6 * smooth(0.95, 0.4, t), elbow = Math.exp(-(((t - 1) / 0.16) ** 2));
  const wild = noise3(s * 2.1 + (side === "l" ? 7 : 0), t * 5, c * 2.1);
  // Beuge: drei Stauchfalten vorn, die nach hinten auslaufen. Außen am Ellbogen Reserve, damit er beim Beugen nicht einfällt.
  const inner = Math.max(0, Math.cos(turn + 0.35)) ** 1.3, crush = 0.0078 * inner * Math.exp(-(((t - 1.0) / 0.21) ** 2)) * Math.cos((t - 1) * 27 + 0.5 * s + 0.4 * wild), bulge = 0.006 * elbow * Math.max(0, -c);
  // Vom Ellbogen zur Tülle zwei lange Zugfalten, oben am Kopf kurze Einhaltefalten
  const long = 0.0072 * smooth(1.1, 1.42, t) * (pipe((off * 2.5 + (t - 1.5) * 1.6 + wild * 0.5) / Math.PI) - 0.1) * (0.6 + 0.4 * Math.max(0, Math.cos(off * 0.5)));
  const drape = 0.0036 * smooth(0.35, 0.6, t) * smooth(1.05, 0.8, t) * Math.cos(turn * 2 + t * 7 + wild);
  const r = round(t) + hang(t) * down - flat + crush + bulge + long + drape + 0.0011 * wild + lift, x = arm.x, z = arm.z(t);
  return arm.at(t).addScaledVector(x, s * r).addScaledVector(z, c * r);
}
/** Bis hierher läuft die Kugel des Ärmels, dann der Arm */
const HEAD = 0.42, TUCK = 0.048, /** So hoch liegt sie auf, in Metern */ LAP = 0.0013;
function sleeveAt(arm: Arm, side: Side): Surface {
  return (u, v) => {
    // Die Naht liegt wie eine Kappnaht auf dem Rumpf, damit sie in keiner Haltung aufklafft
    const turn = u * Math.PI * 2, hidden = Math.max(0, TUCK - v) / TUCK, t = (Math.max(0, v - TUCK) / (1 - TUCK)) * CUFF.to;
    if (hidden) { const p = armhole(turn / (Math.PI * 2)), under = smooth(0, 0.6, -Math.sin(turn)); p.addScaledVector(v3(0.055, 1.42, p.z).sub(p).normalize().lerp(v3(-0.3, -0.85, 0.5 * Math.cos(turn)), under).normalize(), mix(0.0075, 0.013, under) * hidden); return onTrunk(p, bodiceFolds(p) + LAP - (LAP + 0.0022) * smooth(0.45, 1, hidden)); }
    if (t >= HEAD) return around(arm, side, turn, t);
    // Vom Armloch im Bogen über die Schulter
    const k = t / HEAD, out = 0.5 + 0.5 * Math.sin(turn), from = armhole(turn / (Math.PI * 2)), to = around(arm, side, turn, HEAD), next = around(arm, side, turn, HEAD + 0.02);
    const leave = v3(0.3, -1, 0).lerp(v3(1, -0.62, 0), smooth(0.1, 0.95, out)).normalize().multiplyScalar(mix(0.03, 0.066, out)), arrive = next.sub(to).normalize().multiplyScalar(mix(0.04, 0.075, out)), k2 = k * k, k3 = k2 * k;
    const p = from.clone().multiplyScalar(2 * k3 - 3 * k2 + 1).addScaledVector(leave, k3 - 2 * k2 + k).addScaledVector(to, 3 * k2 - 2 * k3).addScaledVector(arrive, k3 - k2);
    // Naht: Der Ärmel steht einen Hauch über dem Rumpf, danach eingehaltene Weite
    const normal = p.clone().sub(v3(0.07, 1.4, -0.002)).normalize(), ease = 0.0011 * Math.exp(-(((k - 0.2) / 0.13) ** 2)) * (1 + 0.85 * Math.cos(turn * 11)) * smooth(0.35, 0.8, out);
    return p.addScaledVector(normal, LAP * smooth(0.5, 0.15, k) + ease * smooth(0, 0.1, k));
  };
}

/**
 * Am Armloch sind die Fäden vorn, außen und in der Achsel verschieden lang. Jede Spalte misst deshalb ihre eigene Länge vom Aufschlag her,
 * sonst drängte sich das Gewebe in der Achsel zusammen.
 */
function evenWeave(net: Net, from: number, cols: number): void {
  const at = (i: number) => v3(net.position[i * 3]!, net.position[i * 3 + 1]!, net.position[i * 3 + 2]!), rows = (net.count - from) / cols;
  for (let c = 0; c < cols; c++) for (let j = rows - 2, long = 0; j >= 0; j--) { const i = from + j * cols + c; long -= at(i).distanceTo(at(i + cols)); net.uv[i * 2 + 1] = net.uv[(from + (rows - 1) * cols + c) * 2 + 1]! + long; }
}

export function buildSleeves(source: Source, { cloth, lining, start }: Sewing, cuff: Net, shirt: Net): void {
  const arm = armOf(source);
  start("sleeve");
  for (const side of ["r", "l"] as const) {
    const hand = (at: Surface): Surface => (side === "r" ? at : mirrored(at)), turned = (u: number) => u * Math.PI * 2;
    const from = cloth.count;
    cloth.grid(52, 84, hand(sleeveAt(arm, side)), { closed: true });
    evenWeave(cloth, from, 53);
    // Futter, so weit man in den Ärmel sieht. Am Ende steigt es in den Aufschlag hinein, sonst schaute zwischen beiden der Raum durch.
    lining.grid(40, 12, hand((u, v) => { const t = mix(1.45, CUFF.to + 0.0115, 1 - (1 - v) ** 2); return around(arm, side, turned(u), t, INNER(t)); }), { closed: true, flip: true });
    // Aufschlag: umgelegter Stoff mit runder Kante oben und unten
    cuff.cloth(60, 7, hand((u, v) => around(arm, side, turned(u), mix(CUFF.from, CUFF.to + 0.012, v), 0.0032 + 0.0012 * Math.sin(Math.PI * v) + groove(0.004 - Math.min(v, 1 - v) * 0.032) * 0.5)), { thick: 0.0024, closed: true, open: "ou" });
    // Hemdmanschette um das Handgelenk, vorn ein wenig zu sehen
    const wrist = (u: number, t: number, lift: number) => { const a = turned(u), r = 0.0232 + lift + 0.0006 * noise3(Math.sin(a) * 2, t * 9, Math.cos(a) * 2); return arm.at(t).addScaledVector(arm.x, Math.sin(a) * r * 0.9).addScaledVector(arm.z(t), Math.cos(a) * r * 1.12); };
    shirt.cloth(36, 7, hand((u, v) => wrist(u, mix(1.62, WRIST[side], v), 0.0016 * smooth(0, 0.3, v))), { thick: 0.0016, closed: true, open: "u" });
    // Boden zwischen Manschette und Ärmel, sonst sähe man durch den Ärmel hindurch
    for (const flip of [false, true]) lining.grid(24, 2, hand((u, v) => wrist(u, 1.68, 0).lerp(around(arm, side, turned(u), 1.6, -0.003), v)), { closed: true, flip });
    // Und einer in der Manschette: Neben dem Handgelenk blitzte sonst der Raum dahinter durch
    lining.grid(24, 2, hand((u, v) => wrist(u, 1.67, 0).lerp(arm.at(1.67), v * 0.96)), { closed: true });
    lining.grid(24, 2, hand((u, v) => wrist(u, 1.672, 0).lerp(arm.at(1.672), v * 0.96)), { closed: true, flip: true });
  }
}
