// Das Verdunkeln eines Fensters als Clip `verdunkeln`: Erst klappt je Seite der innere Flügel auf, dann schlägt der Laden zu, links vor
// rechts, zuletzt schließt der Fächer den Bogen. Rückwärts abgespielt gehen Fächer und Läden in umgekehrter Folge wieder auf.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack } from "three";
import { FAN, OPEN, slatTurn } from "./shutter.ts";

const RAD = Math.PI / 180, FPS = 30;
export const SECONDS = 1.9;
/** Wann der linke Laden anschlägt, der rechte folgt `LATE` später. Der Fächer läuft von `FAN_FROM` bis `FAN_TO`. */
export const SLAM = 0.8, LATE = 0.24, FAN_FROM = 0.95, FAN_TO = 1.54;
const part = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = (u: number): number => u * u * (3 - 2 * u);
/** Rückprall nach dem Schlag: zwei kleine Bögen */
const bounce = (t: number, high: number): number => (t <= 0 ? 0 : t < 0.17 ? high * Math.sin((t / 0.17) * Math.PI) : t < 0.28 ? 0.28 * high * Math.sin(((t - 0.17) / 0.11) * Math.PI) : 0);
/** Laden am Gewände, 1 = offen. Er kommt schwer in Gang und fällt dann mit Schwung. */
export const leafAt = (t: number): number => 1 - part(t, 0.16, SLAM) ** 2.3 + bounce(t - SLAM, 0.055);
/** Innerer Flügel, 1 = gefaltet. Beim Zuschlagen hängt er nach (unter 0) und kommt mit dem Schlag an. */
export const wingAt = (t: number): number => 1 - soft(part(t, 0, 0.44)) - 0.07 * Math.sin(part(t, 0.38, SLAM + 0.03) * Math.PI) - bounce(t - SLAM - 0.03, 0.03);
/** Brettchen `k` von 0 (liegt) bis 1 (geschlossen): Das vorderste zieht die anderen eins nach dem anderen mit */
export const slatAt = (t: number, k: number): number => { const last = FAN.slats - 1, lead = last * (part(t, FAN_FROM, FAN_TO) ** 1.5 - bounce(t - FAN_TO, 0.02)); return k === 0 ? 0 : Math.max(0, lead - (last - k)) / k; };

export function shutClip(): AnimationClip {
  const times = Array.from({ length: Math.round(SECONDS * FPS) + 1 }, (_, i) => i / FPS), q = new Quaternion(), e = new Euler();
  const track = (name: string, axis: "y" | "z", deg: (t: number) => number) => new QuaternionKeyframeTrack(`${name}.quaternion`, times, times.flatMap((t) => q.setFromEuler(axis === "y" ? e.set(0, deg(t) * RAD, 0) : e.set(0, 0, deg(t) * RAD)).toArray()));
  const tracks = ([["links", -1, 0], ["rechts", 1, LATE]] as const).flatMap(([name, side, late]) => [
    track(`laden-${name}`, "y", (t) => side * OPEN.leaf * leafAt(t - late)),
    track(`fluegel-${name}`, "y", (t) => -side * OPEN.wing * wingAt(t - late)),
    ...Array.from({ length: FAN.slats - 1 }, (_, i) => track(`faecher-${name}-${i + 2}`, "z", (t) => slatTurn(side, i + 1) * slatAt(t - late / 3, i + 1))),
  ]);
  return new AnimationClip("verdunkeln", SECONDS, tracks);
}
