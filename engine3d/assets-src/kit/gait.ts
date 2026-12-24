// Gang auf der Stelle. Der stehende Fuß läuft genau so schnell nach hinten, wie die Figur vorwärts kommt, und rollt von
// der Ferse über den Ballen ab. Alles andere (Hüfte, Schultern, Arme, Kopf) ist darauf abgestimmt.
import type { Poser } from "./clip.ts";
import type { Side } from "./rig.ts";

export type Gait = {
  seconds: number; /** Strecke je Zyklus in Metern. */ stride: number;
  /** Anteil am Boden, 0,5 bis 0,65. */ duty?: number;
  /** Fußgelenk über Boden und Sohle: Ferse hinter, Zehengelenk vor dem Knöchel. */ heel: number; ball: number; ballHeight: number;
  /** Fuß anheben im Schwung in Metern. */ lift?: number;
  /** Hüfte: Absenkung, Wippen, seitliches Pendeln in Metern, Drehung und Kippen in Grad. */ drop: number; bob?: number; sway?: number; yaw?: number; roll?: number;
  /** Oberkörper: Neigung nach vorn, Gegendrehung. */ lean?: number; twist?: number;
  /** Arme: Schwung, Beugung am Ellbogen, Abstand vom Körper in Grad. */ arms?: number; elbow?: number; spread?: number;
  /** Fußspitzen nach außen, Knie nach außen. */ toes?: number; /** Füße seitlich versetzt, negativ = enger. */ width?: number;
  /** Abrollen: Aufsetzwinkel der Ferse und Abstoß in Grad. */ strike?: number; push?: number;
  /** Mitte des Schritts vor oder hinter der Hüfte. */ shift?: number;
};
const RAD = Math.PI / 180, TAU = Math.PI * 2, mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (a: number, b: number, t: number) => { const s = Math.min(1, Math.max(0, (t - a) / (b - a))); return s * s * (3 - 2 * s); };

type FootPose = { z: number; y: number; pitch: number; toe: number };

/** Lage eines Fußes, `phase` 0 = Ferse setzt auf. `ankle` ist die Höhe des Gelenks über der Sohle. */
export function footPath(g: Gait, ankle: number, phase: number): FootPose {
  const duty = g.duty ?? 0.5, strike = g.strike ?? 20, push = g.push ?? 52, travel = g.stride * duty, ph = phase - Math.floor(phase);
  /** Drehung um einen Punkt der Sohle (z, y vor dem Gelenk): Wo steht das Gelenk? */
  const about = (z: number, y: number, pitch: number) => { const c = Math.cos(pitch * RAD), s = Math.sin(pitch * RAD), dy = ankle - y, dz = -z; return { z: z + dy * s + dz * c, y: y + dy * c - dz * s }; };
  const stance = (s: number): FootPose => {
    const flat = (g.shift ?? 0) + travel * (0.5 - s);
    if (s < 0.2) { const pitch = -strike * (1 - smooth(0, 0.2, s)), p = about(-g.heel, 0, pitch); return { z: flat + p.z, y: p.y, pitch, toe: 0 }; }
    // Abstoß: Der Fuß dreht um das Zehengelenk, die Zehen bleiben flach liegen.
    const pitch = push * smooth(0.5, 1.12, s) / smooth(0.5, 1.12, 1), p = about(g.ball, g.ballHeight, pitch);
    return { z: flat + p.z, y: p.y, pitch, toe: pitch };
  };
  if (ph <= duty) return stance(ph / duty);
  const t = (ph - duty) / (1 - duty), a = stance(1), b = stance(0), speed = g.stride * (1 - duty), h00 = (1 + 2 * t) * (1 - t) ** 2, h10 = t * (1 - t) ** 2, h01 = t * t * (3 - 2 * t), h11 = t * t * (t - 1);
  return {
    z: h00 * a.z + h10 * -speed + h01 * b.z + h11 * -speed * 0.6,
    y: mix(a.y, b.y, smooth(0.05, 0.75, t)) + (g.lift ?? 0.05) * Math.sin(Math.PI * t),
    pitch: mix(mix(a.pitch, a.pitch * 0.7, smooth(0.1, 0.4, t)), b.pitch, smooth(0.2, 0.88, t)), toe: a.toe * (1 - smooth(0.1, 0.5, t)),
  };
}

/** Stellt einen Augenblick des Gangs. `phase` 0 = linke Ferse setzt auf, 0,5 = rechte. */
export function walkPose(p: Poser, phase: number, g: Gait): void {
  const c = Math.cos(phase * TAU), s = Math.sin(phase * TAU), twice = (shift: number) => Math.cos((phase - shift) * 2 * TAU), ankle = p.at("foot_l")[1];
  const yaw = g.yaw ?? 8, twist = g.twist ?? 13, lean = g.lean ?? 4, bob = g.bob ?? 0.013, roll = g.roll ?? 3.5;
  // Hüfte: am tiefsten kurz nach dem Aufsetzen, am höchsten über dem Standbein, pendelt zum Standbein
  p.move("hips", -(g.sway ?? 0.012) * s, -g.drop - bob * twice(0.05), 0.004 * twice(0.2));
  p.turn("hips", lean * 0.35 + 0.8 * twice(0.02), yaw * c, roll * s);
  p.turn("spine", lean * 0.45, -(yaw + twist) * 0.45 * c, -roll * 0.75 * s);
  p.turn("chest", lean * 0.3 + 1.1 * twice(0.1), -(yaw + twist) * 0.55 * Math.cos((phase - 0.02) * TAU), -roll * 0.6 * s);
  // Kopf bleibt ruhig auf dem Weg, nickt nur mit dem Schritt nach
  p.turn("neck", -lean * 0.3, twist * 0.45 * c, roll * 0.15 * s);
  p.turn("head", -lean * 0.45 - 1.4 * twice(0.16), twist * 0.5 * Math.cos((phase - 0.03) * TAU), roll * 0.2 * s);
  for (const [side, sign, off] of [["l", -1, 0], ["r", 1, 0.5]] as const) {
    const f = footPath(g, ankle, phase - off + 1), hip = p.at(`thigh_${side}`);
    p.foot(side as Side, { at: [hip[0] + sign * (g.width ?? -0.006), f.y, f.z], pitch: f.pitch, toe: f.toe, yaw: g.toes ?? 5 });
    // Arm gegengleich zum Bein, Unterarm und Hand hängen nach
    const arm = Math.cos((phase - off - 0.03) * TAU), late = Math.cos((phase - off - 0.1) * TAU), swing = g.arms ?? 27;
    p.turn(`shoulder_${side}`, 0, -sign * arm * 3, sign * (1.5 - 1.2 * twice(0.12)));
    p.turn(`upperarm_${side}`, swing * arm - 3, 0, sign * (g.spread ?? 3));
    p.turn(`forearm_${side}`, -(g.elbow ?? 20) - swing * 0.5 * Math.max(-0.6, -late), sign * -6, 0);
    p.turn(`hand_${side}`, 7 * Math.cos((phase - off - 0.18) * TAU), 0, 0);
  }
}
