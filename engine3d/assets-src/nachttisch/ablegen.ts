// Vita legt die Box ihrer Mutter in die Schublade: ein Ablauf für drei Modelle. Schublade, Box und Vita haben je einen eigenen Clip,
// alle rechnen hier ihre Orte aus, deshalb greifen die Hände genau zu. Meter im Bezug des Nachttischs (+Z ins Zimmer), Zeit ab Beginn.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { keyed } from "../kit/clip.ts";
import type { V2, V3 } from "../kit/solid.ts";

export const SECONDS = 14.4;
/** So heißen die Clips. Sie beginnen im selben Augenblick (`szenen.json` und `signals` im Zimmer). */
export const CLIP = { drawer: "zuschieben", box: "in-die-schublade", vita: "box-ablegen" } as const;
/** Vita steht hier und blickt zur Wand. */
export const STAND = { x: 0.07, z: 0.56 } as const;
/** Schublade: so weit zieht sie heraus, so weit bleibt sie am Ende offen */
export const OPEN = 0.262, GAP = 0.008;
/** Mitte der Box auf dem Boden der geschlossenen Schublade. Sie liegt quer, die Vorderseite zeigt zu Vitas Bett. */
export const REST: V3 = [0, 0.3395, 0.0395];
/** Augenblicke des Ablaufs in Sekunden */
export const BEATS = { hears: 4.8, kneels: 7.1, over: 8.9, lies: 10, lets: 10.45, pushes: 10.95, shut: 12.35, rises: 12.9 } as const;

const FPS = 30, B = BEATS;
type Keys = readonly (readonly [number, number])[];
const curve = (keys: Keys) => (t: number) => keyed(t, keys as V2[]);

/** Auszug der Schublade. Sie steht schon offen, wenn das Bild aufgeht: Vita hat die Box gerade herausgeholt. */
export const pulled = curve([[0, 0], [0.25, OPEN], [B.pushes, OPEN], [B.shut, GAP], [SECONDS, GAP]]);
const HOLD: V3 = [0.055, 0.925, 0.345];
const boxX = curve([[0, HOLD[0]], [B.kneels, HOLD[0]], [B.over, REST[0]], [SECONDS, REST[0]]]);
/** Sie hebt sie einmal kurz an, wie um ihr Gewicht zu spüren. Bei den Schritten drückt sie sie an sich. */
const boxY = curve([[0, HOLD[1]], [1.7, HOLD[1] + 0.004], [3, HOLD[1] + 0.024], [4.5, HOLD[1]], [B.hears + 0.7, HOLD[1] + 0.016], [B.kneels, HOLD[1] + 0.012], [B.over, 0.545], [B.lies, REST[1]], [SECONDS, REST[1]]]);
const boxZ = curve([[0, HOLD[2]], [B.hears, HOLD[2]], [B.hears + 0.7, HOLD[2] + 0.02], [B.kneels, HOLD[2] + 0.018], [B.over, REST[2] + OPEN], [B.pushes, REST[2] + OPEN]]);
/** Ort der Box. In der Schublade fährt sie mit ihr. */
export const boxAt = (t: number): V3 => [boxX(t), boxY(t), t < B.pushes ? boxZ(t) : REST[2] + pulled(t)];
/** Neigung zu ihr hin, damit sie den Deckel ansieht, in Grad */
export const boxTilt = curve([[0, 9], [3, 15], [B.hears, 9], [B.hears + 0.7, 2], [B.kneels + 0.5, 0], [SECONDS, 0]]);
/** Drehung der Box: Grundlage quer, dazu die Neigung um Vitas Querachse */
export const boxTurn = (t: number) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (boxTilt(t) * Math.PI) / 180).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2));

const times = Array.from({ length: Math.round(SECONDS * FPS) + 1 }, (_, i) => i / FPS);
/** Clip der Schublade, bewegt den Knoten `lade` */
export const drawerClip = () => new AnimationClip(CLIP.drawer, SECONDS, [new VectorKeyframeTrack("lade.position", times, times.flatMap((t) => [0, 0, pulled(t)]))]).optimize();
/** Clip der Box, bewegt den Knoten `kasten`. Ihr Ursprung im Zimmer ist der des Nachttischs. */
export const boxClip = () => new AnimationClip(CLIP.box, SECONDS, [
  new VectorKeyframeTrack("kasten.position", times, times.flatMap(boxAt)),
  new QuaternionKeyframeTrack("kasten.quaternion", times, times.flatMap((t) => boxTurn(t).toArray())),
]).optimize();
