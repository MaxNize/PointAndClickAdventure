// Schiene und Zug: Messingrohr im Portal, darüber geführt die Zugkordel, die links vorn bei Lio herunterhängt. Zwei
// Stränge laufen über eine Doppelrolle. Zieht man den einen herunter, geht der andere hoch.
import { AnimationClip, QuaternionKeyframeTrack, Quaternion, Vector3, VectorKeyframeTrack, type KeyframeTrack, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { RAIL, SECONDS } from "./stoff.ts";

/** Obere Rolle über Lio, untere Rolle auf dem Portalbalken (Oberkante 5 m). Dazwischen läuft die Kordel über den Saal. */
const UPPER: V3 = [-2.95, 4.9, 1.85], BEAM: V3 = [-2.3, 5.085, 0.05], CEILING = 6.2, WHEEL = 0.052, CORD = 0.009, GAP = 0.025;
const flat = new Vector3(BEAM[0] - UPPER[0], 0, BEAM[2] - UPPER[2]).normalize(), axis = new Vector3(0, 1, 0).cross(flat);
/** Griffhöhe der beiden Stränge bei geschlossenem Vorhang und wie weit sie wandern. */
const PULL = 0.3, LOW = 1.12, ENDS = [{ name: "zug-auf", side: -1, y: LOW + PULL, move: -PULL }, { name: "zug-zu", side: 1, y: LOW, move: PULL }] as const;

const beside = (p: V3, side: number, along: number, y: number): V3 => [p[0] + axis.x * side * GAP + flat.x * along, p[1] + y, p[2] + axis.z * side * GAP + flat.z * along];
/** Ort, an dem ein Strang von der oberen Rolle fällt. */
const drop = (side: number): V3 => beside(UPPER, side, -WHEEL, 0);
export const GRIP: V3 = [UPPER[0], 1.36, drop(0)[2]];

/** Rolle mit zwei Rillen zwischen zwei Backen, Achse quer zur Kordel. */
function block(kit: Kit, at: V3): Object3D[] {
  const w = 0.047, groove: V2[] = [[0.012, -w], [WHEEL + 0.006, -w], [WHEEL + 0.006, -w + 0.006], [WHEEL - 0.009, -GAP], [WHEEL + 0.005, -0.003], [WHEEL + 0.005, 0.003], [WHEEL - 0.009, GAP], [WHEEL + 0.006, w - 0.006], [WHEEL + 0.006, w], [0.012, w]];
  const up: V3 = [axis.x, 0, axis.z], turn = (Math.atan2(axis.x, axis.z) * 180) / Math.PI;
  const cheek = kit.extrude([[-0.02, 0.1], [-0.034, 0.02], [-0.03, -0.03], [0, -0.05], [0.03, -0.03], [0.034, 0.02], [0.02, 0.1]], { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0, center: true });
  return [
    kit.mesh(kit.place(kit.lathe(groove, { segments: 18, bevel: 0 }), { at, up }), "messing"),
    ...[-1, 1].map((s) => kit.mesh(kit.place(cheek, { at: [at[0] + axis.x * s * 0.054, at[1], at[2] + axis.z * s * 0.054], rotate: [0, turn, 0] }), "gusseisen")),
    kit.mesh(kit.place(kit.lathe([[0, -0.066], [0.012, -0.066], [0.012, 0.066], [0, 0.066]], { segments: 10, bevel: 0.002 }), { at, up }), "stahl-blank"),
  ];
}

export function pulleys(kit: Kit): Object3D[] {
  const turn = (Math.atan2(axis.x, axis.z) * 180) / Math.PI, bridge = (at: V3, y: number) => kit.mesh(kit.place(kit.bevelBox(0.046, 0.014, 0.122, { bevel: 0.002, rim: 0 }), { at: [at[0], at[1] + y, at[2]], rotate: [0, turn, 0] }), "gusseisen");
  // Über dem Balken steht der Bock auf dem Kopf: Fuß unten, Rolle oben.
  const standing = kit.group(...block(kit, [0, 0, 0]));
  standing.position.set(...BEAM);
  const strands = [-1, 1].flatMap((side) => {
    const over = (p: V3, from: number, to: number) => Array.from({ length: 5 }, (_, i) => { const a = ((from + ((to - from) * i) / 4) * Math.PI) / 180; return beside(p, side, -Math.cos(a) * WHEEL, Math.sin(a) * WHEEL); });
    return kit.mesh(kit.cord([beside(UPPER, side, -WHEEL, -0.03), ...over(UPPER, 0, 84), ...over(BEAM, 96, 180), beside(BEAM, side, WHEEL, -0.09)], { radius: CORD, lay: 20, steps: 3 }), "gold");
  });
  return [
    ...block(kit, UPPER), bridge(UPPER, 0.1),
    kit.mesh(kit.tube([[UPPER[0], UPPER[1] + 0.1, UPPER[2]], [UPPER[0], CEILING, UPPER[2]]], 0.009, { radial: 8 }), "gusseisen"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.05, 0], [0.05, 0.008], [0.02, 0.018], [0, 0.018]], { segments: 12, bevel: 0 }), { at: [UPPER[0], CEILING - 0.001, UPPER[2]], up: [0, -1, 0] }), "gusseisen"),
    standing, kit.mesh(kit.place(kit.bevelBox(0.13, 0.03, 0.15, { bevel: 0.003, rim: 0 }), { at: [BEAM[0], BEAM[1] - 0.07, BEAM[2]], rotate: [0, turn, 0] }), "holz-dunkel"),
    ...strands,
  ];
}

/** Die beiden Stränge. Sie hängen in `zug`, damit der Clip sie als Ganzes schwingen lässt. */
export function pullCords(kit: Kit): Object3D {
  const swing = kit.group();
  swing.name = "zug";
  swing.position.set(...UPPER);
  for (const end of ENDS) {
    const top = drop(end.side), length = top[1] - end.y, line = kit.group(kit.mesh(kit.cord(Array.from({ length: 9 }, (_, i): V3 => [0, (-length * i) / 8, 0]), { radius: CORD, lay: 14, steps: 3 }), "gold")), tip = kit.group();
    const local: V3 = [top[0] - UPPER[0], 0, top[2] - UPPER[2]];
    line.name = end.name; line.position.set(...local);
    tip.name = `${end.name}-griff`; tip.position.set(local[0], local[1] - length, local[2]);
    if (end.side < 0) tip.add(kit.mesh(kit.place(kit.tassel({ length: 0.26, radius: 0.031, seed: "zug" }), { at: [0, 0.03, 0] }), "gold"));
    else tip.add(kit.mesh(kit.place(kit.lathe(kit.curve([[0, 0], [0.013, 0.004], [0.022, 0.025], [0.019, 0.06], [0.011, 0.085], [0.014, 0.1], [0.008, 0.112], [0, 0.113]], 2), { segments: 12, bevel: 0 }), { at: [0, -0.095, 0] }), "holz-dunkel"));
    swing.add(line, tip);
  }
  return swing;
}

export function rail(kit: Kit): Object3D[] {
  const socket = kit.lathe([[0, 0], [0.045, 0], [0.045, 0.007], [0.026, 0.014], [0.021, 0.036], [0, 0.036]], { segments: 14, bevel: 0 });
  return [
    kit.mesh(kit.tube([[-2.09, RAIL, 0], [2.09, RAIL, 0]], 0.012, { radial: 10 }), "messing"),
    ...[-1, 1].map((s) => kit.mesh(kit.place(socket, { at: [s * 2.1, RAIL, 0], up: [-s, 0, 0] }), "messing")),
    // Aufhängung in der Mitte, dort stoßen die Hälften zusammen und kein Ring muss vorbei.
    kit.mesh(kit.place(kit.bevelBox(0.018, 0.05, 0.03, { rim: 0 }), { at: [0, RAIL + 0.026, 0] }), "gusseisen"),
  ];
}

/** Der Zug zum Clip `auf`: ein kräftiger Ruck am Anfang, am Ende Ruhe. Rückwärts zieht es den anderen Strang. */
export function pullTracks(): KeyframeTrack[] {
  const times = Array.from({ length: 37 }, (_, i) => (i / 36) * SECONDS), ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); }, tracks: KeyframeTrack[] = [];
  const pulled = (t: number) => 0.62 * ease(t / 0.55) + 0.38 * ease((t - 0.5) / 1.2);
  for (const end of ENDS) {
    const top = drop(end.side).map((v, i) => v - UPPER[i]), length = drop(end.side)[1] - end.y;
    tracks.push(new VectorKeyframeTrack(`${end.name}.scale`, times, times.flatMap((t) => [1, (length - end.move * pulled(t)) / length, 1])));
    tracks.push(new VectorKeyframeTrack(`${end.name}-griff.position`, times, times.flatMap((t) => [top[0], top[1] - length + end.move * pulled(t), top[2]])));
  }
  const q = new Quaternion(), forward = new Vector3(axis.x, 0, axis.z);
  tracks.push(new QuaternionKeyframeTrack("zug.quaternion", times, times.flatMap((t) => q.setFromAxisAngle(forward, 0.022 * Math.sin((Math.PI * t) / SECONDS) ** 2 * Math.sin(t * 6.5)).toArray())));
  return tracks;
}

/** Klickkörper des Zugs. */
export const pullBox = (kit: Kit) => kit.place(kit.bevelBox(0.18, 3.9, 0.16, { bevel: 0 }), { at: [UPPER[0], 2.95, drop(0)[2]] });
export const withPull = (clip: AnimationClip) => new AnimationClip(clip.name, clip.duration, [...clip.tracks, ...pullTracks()]);
