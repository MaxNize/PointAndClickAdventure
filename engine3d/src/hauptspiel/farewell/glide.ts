// Gleitende Kamera für Szenen, deren Tempo der Spieler bestimmt. Eine neue Ansicht löst die alte nie ab, sie wächst über sie: Ort,
// Tempo und Beschleunigung bleiben stetig, auch wenn mitten in der Fahrt schon die nächste Ansicht verlangt wird.
import { MathUtils } from "three";
import type { V3 } from "../../features/director/track.ts";

/** Ort in Metern, Blick und Bildwinkel in Grad (`yaw` nach rechts, `pitch` nach oben, `fov` senkrecht), `sharp`: Abstand der Schärfe (m) */
export type View = { position: V3; yaw: number; pitch: number; fov: number; blur: number; sharp: number };
/** Ansicht, die in `sec` Sekunden langsam von `from` nach `to` zieht */
export type Drift = { from: View; to: View; sec: number };
export type Pose = { position: V3; target: V3; fov: number; blur: number; sharp: number };

const RAD = MathUtils.DEG2RAD, LEAST = 2.8;
/** Richtwerte für die Dauer eines Übergangs: höchste Beschleunigung (m/s²) und höchster Schwenk (Grad je s) */
const PULL = 1, PAN = 7;
/** So lange (s) hat jede Ansicht mindestens, bevor die nächste über sie wächst */
const APART = 1.3;

/** Ansicht aus Ort und Ziel, scharf ist das Ziel */
export function viewOf(position: V3, target: V3, fov: number, blur = 0): View {
  const [x, y, z] = position.map((p, i) => target[i]! - p) as [number, number, number], flat = Math.hypot(x, z);
  return { position, yaw: Math.atan2(x, -z) / RAD, pitch: Math.atan2(y, flat) / RAD, fov, blur, sharp: Math.hypot(flat, y) };
}
const zoom = (fov: number) => Math.log(Math.tan((fov * RAD) / 2));
function mix(a: View, b: View, k: number): View {
  const m = (x: number, y: number) => MathUtils.lerp(x, y, k);
  return {
    position: a.position.map((p, i) => m(p, b.position[i]!)) as unknown as V3, yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch),
    fov: (2 * Math.atan(Math.exp(m(zoom(a.fov), zoom(b.fov))))) / RAD, blur: m(a.blur, b.blur), sharp: Math.exp(m(Math.log(a.sharp), Math.log(b.sharp))),
  };
}
export const driftAt = ({ from, to, sec }: Drift, t: number): View => mix(from, to, MathUtils.smootherstep(t, 0, sec));
export function poseOf({ position, yaw, pitch, fov, blur, sharp }: View): Pose {
  const [x, y, z] = position, a = yaw * RAD, b = pitch * RAD;
  return { position, target: [x + sharp * Math.sin(a) * Math.cos(b), y + sharp * Math.sin(b), z - sharp * Math.cos(a) * Math.cos(b)], fov, blur, sharp };
}

export function createGlide(start: View) {
  type Layer = { at(t: number): View; born: number; sec: number };
  let layers: Layer[] = [{ at: () => start, born: 0, sec: 0 }];
  const share = ({ born, sec }: Layer, t: number) => (sec ? MathUtils.smootherstep(t, born, born + sec) : Number(t >= born));
  const viewAt = (t: number) => layers.reduce<View>((view, layer, i) => (i ? mix(view, layer.at(t - layer.born), share(layer, t)) : layer.at(t - layer.born)), start);
  return {
    viewAt,
    /** Ab `t` gilt `drift`. Ohne `sec` richtet sich die Dauer nach Weg und Drehung, 0 ist ein Schnitt. Wer schneller weiterklickt als `APART`, überspringt Ansichten. */
    go(t: number, drift: Drift, sec?: number) {
      layers = layers.filter((l) => l.born <= t);
      const born = layers.length > 1 && sec !== 0 ? Math.max(t, layers.at(-1)!.born + APART) : t, last = layers.at(-1)!, from = [viewAt(t), last.at(born - last.born)];
      const most = (of: (v: View) => number) => Math.max(...from.map(of)), { position, yaw, pitch } = drift.from;
      const far = most((v) => Math.hypot(...v.position.map((p, i) => p - position[i]!))), turn = most((v) => Math.max(Math.abs(v.yaw - yaw), Math.abs(v.pitch - pitch)));
      const done = layers.findLastIndex((l) => share(l, t) === 1);
      layers = [...layers.slice(Math.max(0, done)), { at: (at) => driftAt(drift, at), born, sec: sec ?? Math.max(LEAST, Math.sqrt((5.8 * far) / PULL), (1.9 * turn) / PAN) }];
    },
  };
}
export type Glide = ReturnType<typeof createGlide>;
