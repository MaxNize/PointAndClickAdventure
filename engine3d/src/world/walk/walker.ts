// Etwas mit Beinen läuft einen Weg entlang, hält an und kniet sich hin. Hier kommt alles zusammen: Fußabdrücke (steps.ts),
// Körper (body.ts) und Gelenke (leg.ts). Ohne Szene, also in Node prüfbar. In die Szene überträgt es world/walkers.ts.
import { Quaternion, Vector3 } from "three";
import { createBody, STEP, type BodyPose, type BodySpec, type Ground } from "./body.ts";
import { solveLeg, type LegAngles, type LegBuild } from "./leg.ts";
import { createRoute, type RouteSpec } from "./route.ts";
import { planSteps, type Footing, type Gait, type Stand } from "./steps.ts";

export type WalkerLeg = LegBuild & Stand & {
  /** Höhe des Fußgelenks über der Sohle */ ankle: number;
  /** So weit federt die Schiene unter Last ein, in Metern */ give: number;
};
export type WalkerSpec = RouteSpec & Gait & BodySpec & { legs: readonly WalkerLeg[] };
export type LegPose = LegAngles & {
  /** So weit ist die Schiene eingefedert */ shorter: number;
  /** Drehung des Fußes im Bezug der Schiene */ foot: Quaternion;
  /** Sohle und Fußgelenk in der Welt */ sole: Vector3; joint: Vector3; /** Fuß am Boden */ planted: boolean;
};
export type Walker = {
  readonly body: BodyPose; readonly legs: readonly LegPose[];
  readonly time: number; /** Ankunft: Alle Füße stehen */ readonly arrival: number; readonly kneeling: number;
  /** Lässt Zeit vergehen. Gibt die Füße zurück, die dabei aufgesetzt haben. */
  update(dtSec: number): number[];
  /** Solange `on`, kniet es sich nach der Ankunft hin */ kneel(on: boolean): void;
  /** Springt an den Anfang oder ans Ende, dort kniend oder stehend, ohne nachzuschwingen */ reset(to: "start" | "end", knelt?: boolean): void;
  /** Springt an eine Zeit und rechnet alles bis dahin */ seek(t: number): void;
};

const UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0), BEND = new Vector3(0, 0, 1);
/** Höhe des Fußes über seinem Schritt, 0 bis 1: hebt weich ab, fällt schwer */
const PEAK = 0.44;
const arc = (u: number) => (u < PEAK ? Math.sin(((u / PEAK) * Math.PI) / 2) ** 2 : 1 - ((u - PEAK) / (1 - PEAK)) ** 1.7);
const smooth = (u: number) => u * u * (3 - 2 * u);
/** Der Fuß löst sich mit der Ferse zuerst und kommt mit gehobener Spitze an (Bogenmaß) */
const toe = (u: number) => 0.62 * Math.sin(Math.PI * Math.min(1, u * 1.5)) ** 2 * (1 - u) - 0.2 * Math.sin(Math.PI * Math.max(0, u * 2 - 1)) ** 2;
/** Last auf einem Fuß: nach dem Tritt schwingt die Feder einmal über, vor dem Abheben wird sie frei */
const load = ({ since, until, swing }: Footing) => {
  if (swing > 0) return 0;
  const s = Math.min(since, 9); // aus dem Stand heraus ist es unendlich lange her
  return (1 - Math.exp(-s / 0.07) * Math.cos(s * 21)) * Math.min(1, until / 0.09);
};
const SPAN = 0.12;

export function createWalker(spec: WalkerSpec, ground: Ground): Walker {
  const route = createRoute(spec), steps = planSteps(route, spec.legs, spec, spec), body = createBody(route, steps, spec.legs, ground, spec);
  const legs = spec.legs.map((): LegPose => ({ hip: 0, thigh: 0, shin: 0, miss: 0, shorter: 0, foot: new Quaternion(), sole: new Vector3(), joint: new Vector3(), planted: true }));
  const normal = new Vector3(), turn = new Quaternion(), q = new Quaternion(), back = new Quaternion(), local = new Vector3();
  let owed = 0;

  const slopeAt = (x: number, z: number) => normal.set(ground(x - SPAN, z) - ground(x + SPAN, z), 2 * SPAN, ground(x, z - SPAN) - ground(x, z + SPAN)).normalize();
  const poseLeg = (i: number) => {
    const leg = spec.legs[i]!, out = legs[i]!, f = steps.at(i, body.time), u = f.swing, k = smooth(u), { before: a, after: b } = f;
    out.sole.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
    const floor = ground(out.sole.x, out.sole.z), level = ground(a.x, a.z) * (1 - k) + ground(b.x, b.z) * k;
    // Über eine Kuppe hinweg steigt der Fuß mit, statt sie zu streifen
    out.sole.y = u > 0 ? Math.max(level + spec.lift * arc(u), floor + 0.25 * spec.lift * arc(u)) : floor;
    turn.setFromUnitVectors(UP, slopeAt(out.sole.x, out.sole.z)).multiply(q.setFromAxisAngle(UP, a.yaw + (b.yaw - a.yaw) * k)).multiply(q.setFromAxisAngle(SIDE, toe(u)));
    out.joint.set(0, leg.ankle, 0).applyQuaternion(turn).add(out.sole);
    out.shorter = leg.give * load(f);
    out.planted = u === 0;
    local.copy(out.joint).sub(body.pose.at).applyQuaternion(back);
    Object.assign(out, solveLeg(leg, [local.x, local.y, local.z], out.shorter));
    out.foot.copy(body.pose.turn).multiply(q.setFromAxisAngle(UP, out.hip)).multiply(q.setFromAxisAngle(BEND, out.thigh + out.shin)).invert().multiply(turn);
  };
  const pose = () => { back.copy(body.pose.turn).invert(); for (let i = 0; i < legs.length; i++) poseLeg(i); };
  const run = (dtSec: number) => {
    const from = body.time;
    // Die Lage hängt nur von der Zahl der festen Stufen ab, der Rest wartet auf das nächste Bild.
    owed += dtSec;
    while (owed > STEP / 2) { body.step(); owed -= STEP; }
    pose();
    return steps.landed(from, body.time);
  };
  pose();
  return {
    body: body.pose, legs, arrival: steps.seconds,
    get time() { return body.time; },
    get kneeling() { return body.kneeling; },
    update: run,
    kneel: (on) => body.kneel(on),
    reset(to, knelt = false) { owed = 0; body.kneel(knelt); body.reset(to === "end" ? steps.seconds : 0, knelt); pose(); },
    seek(t) { owed = 0; body.reset(0, false); run(t); },
  };
}
