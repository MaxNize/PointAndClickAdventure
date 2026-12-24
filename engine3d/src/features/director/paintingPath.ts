// Weg der Kamera durch das Gemälde, reine Rechnung in raumlokalen Metern: zwei Bögen, die in der Öffnung ohne Knick
// zusammengehen, und eine Drehung, bei der Lio im Bild bleibt. Die Öffnung liegt bei z 0, das Gemälde dahinter (z < 0).
import { MathUtils, Vector3 } from "three";
import type { CameraGoal } from "../../world/viewCamera.ts";
import { glide, leg, strain, type Leg } from "../../world/rideLegs.ts";

export type Way = "in" | "out";
export type PassInput = {
  way: Way;
  from: CameraGoal;
  /** Lios Fußpunkt nach `t` Sekunden, so wie er voraussichtlich geht */
  lio(t: number): Vector3;
  /** Ruheansicht auf der anderen Seite, wenn Lio dort steht */
  home(lio: Vector3): CameraGoal;
};
/** `along`: wann die Kamera an Lio vorbeikommt (s), `at(t)`: Bild nach `t` Sekunden */
export type Pass = { sec: number; along: number; at(t: number): CameraGoal };

type Style = {
  /** Sekunden bis zur Öffnung und dahinter, Tempo in der Öffnung (m/s), Höhe dort (m) */
  near: number; far: number; speed: number; eye: number;
  /** Dauer der Drehung (s), so weit hebt sich die Kamera im zweiten Bogen zusätzlich (m), so viel öffnet sich der Bildwinkel unterwegs (Grad) */
  turn: number; lift: number; wide: number;
};
export const STYLE: Record<Way, Style> = {
  // Dauer der Sequenzen: Ändert sie sich, zieht der `wait` in tools/content3d/eigene/cutscenes nach (Test).
  in: { near: 3.45, far: 4.45, speed: 2.7, eye: 1.8, turn: 3.7, lift: 0, wide: 6 },
  out: { near: 2.9, far: 5, speed: 2.7, eye: 1.95, turn: 3.7, lift: 0.25, wide: 6 },
};
/** Mitte der Öffnung (raumlokales x) und wie weit die Kamera darin zur Seite darf (m) */
const GATE = { x: 4.8, aside: 0.95 };
/** So weit neben Lio soll die Kamera vorbei (m), näher als `least` nie. */
const BESIDE = { wish: 1.6, least: 1.05 };
/** Die Kamera bleibt vorn und hinten zwischen diesen x, sonst käme sie an Pappeln, Statuen und Wände. */
const BAND = { in: [4.5, 6.6], out: [3.7, 6] } as const;
/** So weit neben der Bildmitte darf Lio stehen, bevor es zählt (Grad) */
const INSIDE = 24;
const DEG = MathUtils.RAD2DEG;
/** Stützstellen, an denen ein Weg bewertet wird */
const ROWS = 48;
/** Am weitesten zur Seite weicht die Kamera nach diesem Anteil des zweiten Bogens aus. */
const TOP = 0.36;

const yawOf = (d: Vector3) => Math.atan2(d.x, d.z) * DEG;
const pitchOf = (d: Vector3) => Math.atan2(d.y, Math.hypot(d.x, d.z)) * DEG;
/** Derselbe Winkel, höchstens eine halbe Drehung von `near` entfernt */
const unwrap = (a: number, near: number) => near + MathUtils.euclideanModulo(a - near + 180, 360) - 180;
const bump = (x: number) => { const s = MathUtils.clamp(x, 0, 1); return 64 * (s * (1 - s)) ** 3; };

/** Lios Mitte über dem Fußpunkt (m) */
export const BODY = 1.05;

type Try = { cost: number; drift: number; make(): Pass };
/** Wandert Lio schneller durchs Bild (Grad je Sekunde), weil er im Durchgang steht oder den Weg der Kamera kreuzt, geht es ruhiger:
 *  langsamer durch die Öffnung (Faktor) oder mit mehr Zeit dahinter (s). */
const DRIFT = 50, CALMER = [[0.55, 0], [1, 1.4], [0.55, 1.4], [0.55, 2.4]] as const;

export function planPass(input: PassInput): Pass {
  const style = STYLE[input.way];
  let best = search(input, style);
  for (const [slower, more] of CALMER) {
    if (best.drift <= DRIFT) break;
    const next = search(input, { ...style, speed: style.speed * slower, far: style.far + more });
    if (next.drift < best.drift) best = next;
  }
  return best.make();
}

function search({ way, from, lio, home }: PassInput, style: Style): Try {
  const { near, far, speed, eye, turn, lift, wide } = style, sec = near + far, into = way === "in" ? -1 : 1;
  const still = new Vector3(), end = home(lio(sec));
  // Geht Lio am Ende noch, fährt die Ruheansicht mit ihm.
  const ending = end.position.clone().sub(home(lio(sec - 0.1)).position).divideScalar(0.1);
  const [y0, p0] = [yawOf(from.target.clone().sub(from.position)), pitchOf(from.target.clone().sub(from.position))], aim = end.target.clone().sub(end.position), p1 = pitchOf(aim);
  let best: Try | undefined;
  for (const gate of [0, -0.5, 0.5, -0.95, 0.95]) for (const aside of [0, 0.4, 0.8, 1.2, 1.6, 2, -0.4, -0.8, -1.2, -1.6]) {
    const x = GATE.x + gate * GATE.aside, door = { position: new Vector3(x, eye, 0), speed: new Vector3(0, 0, into * speed) };
    const a: Leg = leg({ position: from.position, speed: still }, door, near, new Vector3(), 0.5, "end"), b: Leg = leg(door, { position: end.position, speed: ending }, far, new Vector3(aside, lift, 0), TOP, "start");
    const eyeAt = (t: number) => (t < near ? a.at(t) : b.at(t - near));
    const rows = Array.from({ length: ROWS }, (_, i) => { const t = ((i + 1) / ROWS) * sec, p = eyeAt(t), l = lio(t); return { t, p, l, off: l.clone().sub(p) }; });
    const meet = rows.find(({ off }) => off.z * into <= 0) ?? rows.at(-1)!;
    const side = Math.sign(meet.off.x) || -1, y1 = unwrap(yawOf(aim), y0 + 170 * Math.sign(unwrap(side * 90 - y0, 0)));
    let cost = strain(a) + strain(b) + 0.4 * gate * gate, reach = Infinity;
    for (const { p, l, t } of rows) {
      const gap = Math.hypot(p.x - l.x, p.z - l.z, Math.max(0, p.y - l.y - 1.75));
      reach = Math.min(reach, gap);
      cost += 60 * Math.max(0, BESIDE.least - gap) ** 2;
      if (t > near) { const [lo, hi] = BAND[way]; cost += 40 * (Math.max(0, lo - p.x) ** 2 + Math.max(0, p.x - hi) ** 2); }
    }
    cost += 4 * Math.max(0, BESIDE.wish - reach) ** 2;
    if (best && cost >= best.cost) continue;
    // Auf der weiteren Seite herum dauert die Drehung länger, ihr Tempo bleibt.
    const turning = (turn * Math.abs(y1 - y0)) / 170;
    for (let shift = -0.8; shift < 0.85; shift += 0.1) {
      const start = MathUtils.clamp(meet.t - turning / 2 + shift, 0.2, sec - turning);
      const yaw = (t: number) => y0 + (y1 - y0) * glide((t - start) / turning);
      let out = 0, drift = 0, before: number | undefined;
      for (const { t, off } of rows) {
        const seen = unwrap(yawOf(off) - yaw(t), 0);
        out += Math.max(0, Math.abs(seen) - INSIDE) ** 2;
        if (before !== undefined) drift = Math.max(drift, Math.abs(seen - before) / (sec / ROWS));
        before = seen;
      }
      const total = cost + out * 0.02 + Math.max(0, drift - 40) * 0.5 + shift * shift * 0.05;
      if (best && total >= best.cost) continue;
      // Beim Vorbeifahren senkt sich der Blick, je näher und tiefer Lio steht.
      const low = MathUtils.clamp(-pitchOf(meet.off.clone().setX(reach).setZ(0).setY(meet.off.y + BODY)) - 9, 6, 18);
      best = { cost: total, drift, make: () => ({
        sec, along: meet.t,
        at(t) {
          const s = MathUtils.clamp(t, 0, sec), position = eyeAt(s), g = glide((s - start) / turning), over = bump((s - meet.t) / 3.4 + 0.5);
          const pitch = (MathUtils.lerp(p0, p1, g) - low * over) / DEG, yw = yaw(s) / DEG;
          return { position, target: new Vector3(Math.sin(yw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yw) * Math.cos(pitch)).multiplyScalar(5).add(position), fov: MathUtils.lerp(from.fov, end.fov, g) + wide * over };
        },
      }) };
    }
  }
  return best!;
}
