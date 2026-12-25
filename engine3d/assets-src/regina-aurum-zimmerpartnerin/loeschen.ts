// Regina löscht die Tischlampe: Sie beugt sich vor, dreht das Rad des Dochts herunter, verharrt einen Atemzug und richtet sich auf.
// Eine Hand dreht, die andere stützt sich auf den Oberschenkel. Einbau: docs/figuren-import.md, „Eigene Clips und Teile“.
import type { AnimationClip, Quaternion, Vector3 } from "three";
import { keyed } from "../kit/clip.ts";
import type { Extension } from "../kit/import/extend.ts";
import { createStage, facing, mix, v3, type Side, type Stage } from "../kit/import/poseStage.ts";
import { fail, type Source } from "../kit/import/read.ts";
import { closeHand, handAt } from "./griff.ts";
import { createSkirt } from "./rock.ts";

export const LAMP = {
  seconds: 3.8,
  /** `anchor:docht` der Tischlampe, vom Standplatz aus: +Z liegt vor ihr */ wick: [0.075, 0.641, 0.41],
  /** Achse des Rades, zur Lampe hin */ axis: [-0.305, 0, 0.952],
  /** Von hier bis hier liegt die Hand am Rad, in Sekunden */ hold: [1.22, 2.7],
} as const;
const FPS = 30, INTO = v3(...LAMP.axis).normalize(), /** Mitte des Rades, knapp hinter dem Anker */ WHEEL = v3(...LAMP.wick).addScaledVector(INTO, 0.0037);
/** So weit darf ein gestreckter Arm sein Ziel verfehlen, in Metern */
const REACH = 0.002;

type Keys = readonly (readonly [number, number])[];
const curve = (keys: Keys) => (t: number) => keyed(t, keys.map(([a, b]) => [a, b]));
/** Der Kopf führt, dann Becken, Lende, Brust, die Knie geben zuletzt nach. Zurück drücken zuerst die Beine, und der Blick bleibt am längsten bei der Lampe. */
const gaze = curve([[0, 0], [0.42, 1], [2.85, 1], [3.75, 0]]), hips = curve([[0.08, 0], [1.08, 1], [2.66, 1], [3.55, 0]]), spine = curve([[0.13, 0], [1.15, 1], [2.74, 1], [3.66, 0]]), chest = curve([[0.18, 0], [1.2, 1], [2.78, 1], [3.76, 0]]);
const knees = curve([[0.2, 0], [1.14, 1], [2.62, 1], [3.45, 0]]);
/** Gewicht: kurz auf den einen Fuß, dann zur Lampe hin */
const sway = curve([[0, 0], [0.3, -0.012], [1.1, 0.022], [2.65, 0.022], [3.2, -0.007], [3.8, 0]]);
/** Ein Atemzug, während die Flamme ausgeht, und das Ausatmen im Aufrichten. Dabei sinkt der Kopf ein wenig. */
const breath = curve([[1.9, 0], [2.3, 1], [2.75, -0.5], [3.5, 0]]), nod = curve([[1.4, 0], [2.4, 1], [2.75, 1], [3.5, 0]]);
const opened = curve([[0.25, 0], [0.85, 1], [3, 1], [3.6, 0]]), closed = curve([[0.95, 0], [1.22, 1], [2.7, 1], [2.94, 0]]);
/** Drehung des Rades in Grad, in zwei weichen Zügen */
const roll = curve([[0.3, -5], [1.32, -14], [1.68, -46], [1.8, -49], [2.15, -70], [2.7, -70], [3.3, -40]]);
/** Die Hand kommt von hinten unter den Schirm und zieht sich so auch zurück, erst dann hebt sie sich */
const apart = curve([[0.5, 1], [0.95, 0.75], [1.22, 0], [2.7, 0], [2.96, 1], [3.5, 0]]), AWAY = v3(0.03, -0.012, -0.075);
type Way = { weight: (t: number) => number; along: (t: number) => number; /** Umweg nach außen, in Metern */ round: Vector3; elbow: Vector3 };
const TURNS: Way = { weight: curve([[0.05, 0], [0.4, 1], [3.3, 1], [3.8, 0]]), along: curve([[0.05, 0], [1.22, 1], [2.7, 1], [3.77, 0]]), round: v3(0.07, 0.03, 0.02), elbow: v3(0.8, -0.3, -0.5) };
const RESTS: Way = { weight: curve([[0.1, 0], [0.4, 1], [3.35, 1], [3.8, 0]]), along: curve([[0.1, 0], [0.98, 1], [3, 1], [3.75, 0]]), round: v3(-0.065, 0.02, 0.03), elbow: v3(-0.9, 0.1, -0.4) };

function bend(stage: Stage, t: number): void {
  const h = hips(t), k = knees(t), s = spine(t), c = chest(t), g = gaze(t), b = breath(t);
  stage.bone("hips").position.add(v3(sway(t), -0.17 * k, -0.045 * h));
  stage.turn("hips", 15 * h, -6 * h, -5 * h);
  stage.turn("spine", 25 * s - 1.5 * b, -8 * s, -7 * s);
  stage.turn("chest", 27 * c - 2.5 * b, -9 * c, -9 * c);
  stage.turn("shoulder_r", 0, -16 * c, -12 * c - 2.5 * b);
  stage.turn("shoulder_l", 0, 0, 3 * b);
  stage.turn("neck", 4 * g - 10 * c + 2 * nod(t), 0, 6 * c); stage.turn("head", 7 * g - 9 * c + 4 * nod(t), 0, 6 * c);
}

/** Führt eine Hand aus der Haltung von `idle` an ihren Ort */
function guide(stage: Stage, side: Side, way: Way, t: number, to: { wrist: Vector3; hand: Quaternion }): void {
  const s = way.along(t), name = `hand_${side}`, spot = stage.at(name).lerp(to.wrist, s).addScaledVector(way.round, Math.sin(Math.PI * s)), hand = stage.world(name).slerp(to.hand, s), miss = stage.arm(side, spot, hand, way.elbow, way.weight(t));
  if (miss > REACH) fail("figure.stage-reach", `Hand ${side} ist bei ${t.toFixed(2)} s ${(miss * 1000).toFixed(0)} mm zu weit weg`);
}

/** Je weiter das Rad gedreht ist, desto tiefer liegt das Handgelenk: Sonst stieße der Handrücken an den Schirm. */
function atWheel(t: number): { wrist: Vector3; hand: Quaternion } {
  const deg = roll(t);
  return handAt(WHEEL.clone().addScaledVector(AWAY, apart(t)), INTO.clone().add(v3(0, mix(-0.02, 0.22, Math.min(1, (-deg - 14) / 50)), 0)).normalize(), deg);
}

/** Die andere Hand stützt sich auf den Rock über dem Schenkel */
function onThigh(stage: Stage, slid: number): { wrist: Vector3; hand: Quaternion } {
  const hip = stage.at("thigh_l"), knee = stage.at("shin_l"), along = knee.clone().sub(hip).normalize(), up = v3(-0.35, 0, 1), out = up.addScaledVector(along, -up.dot(along)).normalize();
  const hand = facing("l", along.clone().add(v3(0.35, 0, 0)), out.clone().negate()), palm = hip.lerp(knee, mix(0.3, 0.56, slid)).addScaledVector(out, 0.112);
  return { wrist: palm.sub(v3(0.012, -0.05, 0).applyQuaternion(hand)), hand };
}

/** Lider: drei Schläge aus `idle` zu eigenen Zeiten. Einer mit dem Blick zur Lampe, der zweite dauert den Atemzug lang, der dritte im Aufrichten. */
const LIDS = [[0, 0], [0.86, 0.14], [0.916, 0.21], [1.026, 0.31], [1.095, 0.42], [2.4, 2.1], [2.456, 2.26], [2.556, 2.74], [2.625, 2.92], [4.3, 3.24], [4.356, 3.3], [4.466, 3.4], [4.535, 3.48], [6, LAMP.seconds]] as const;
function blink(time: number): number {
  const s = Math.min(time, LIDS.at(-1)![0]), i = Math.max(1, LIDS.findIndex(([at]) => at >= s)), [a, b] = [LIDS[i - 1]!, LIDS[i]!];
  return mix(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
}

function turnWick(stage: Stage): AnimationClip {
  const idle = stage.read("idle", 0), hang = createSkirt(stage);
  return stage.record("lampe-loeschen", LAMP.seconds, FPS, (t) => {
    const plant = stage.holdFeet();
    bend(stage, t);
    plant();
    hang();
    guide(stage, "r", TURNS, t, atWheel(t));
    guide(stage, "l", RESTS, t, onThigh(stage, knees(t)));
    closeHand(stage, idle, opened(t), closed(t));
  }, { clip: "idle", time: blink });
}

export function withLamp(source: Source): Extension {
  const stage = createStage(source);
  return { source: { ...source, clips: [...source.clips, turnWick(stage)] } };
}
