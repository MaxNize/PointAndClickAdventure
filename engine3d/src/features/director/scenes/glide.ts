// Gleitende Kamera für Szenen (FA-E-41), deren Tempo der Spieler bestimmt. Eine neue Ansicht löst die alte nie ab, sie wächst über sie: Ort,
// Tempo und Beschleunigung bleiben stetig, auch wenn mitten in der Fahrt schon die nächste Ansicht verlangt wird.
import { MathUtils } from "three";
import type { V3 } from "../track.ts";
import { calmOf, isCalm } from "./calm.ts";

/** Ort in Metern, Blick und Bildwinkel in Grad (`yaw` nach rechts, `pitch` nach oben, `fov` senkrecht), `sharp`: Abstand der Schärfe (m) */
export type View = { position: V3; yaw: number; pitch: number; fov: number; blur: number; sharp: number };
/** Ansicht, die in `sec` Sekunden langsam von `from` nach `to` zieht, in Ruhe an beiden Enden */
export type Drift = { from: View; to: View; sec: number };
/** Was eine Einstellung zeigt: ein Zug zwischen zwei Ansichten oder jede andere Bewegung, `t` ab ihrem Beginn (s) */
export type Path = Drift | ((t: number) => View);
export type Pose = { position: V3; target: V3; fov: number; blur: number; sharp: number };

const RAD = MathUtils.DEG2RAD, LEAST = 2.8;
/** Richtwerte für die Dauer eines Übergangs: höchste Beschleunigung (m/s²), höchster Schwenk und höchste Neigung (Grad je s) */
const PULL = 1, PAN = 7, TILT = 4;
/** Wächst eine Ansicht über eine laufende Fahrt, addieren sich beide Tempi. Dann wird der Übergang so oft um diesen Faktor länger, bis er ruhig ist. */
const LONGER = 1.15, TRIES = 10;
/** So lange (s) hat jede Ansicht mindestens, bevor die nächste über sie wächst */
const APART = 1.3;

/** Ansicht aus Ort und Ziel, scharf ist das Ziel */
export function viewOf(position: V3, target: V3, fov: number, blur = 0): View {
  const [x, y, z] = position.map((p, i) => target[i]! - p) as [number, number, number], flat = Math.hypot(x, z);
  return { position, yaw: Math.atan2(x, -z) / RAD, pitch: Math.atan2(y, flat) / RAD, fov, blur, sharp: Math.hypot(flat, y) };
}
/** Bildwinkel als Logarithmus: Gleiche Schritte vergrößern das Bild gleich stark */
export const zoom = (fov: number) => Math.log(Math.tan((fov * RAD) / 2));
export const fovOf = (z: number) => (2 * Math.atan(Math.exp(z))) / RAD;
/** Derselbe Blick, aber höchstens eine halbe Drehung neben `yaw`: So schwenkt die Kamera nie außen herum */
export const near = (v: View, yaw: number): View => ({ ...v, yaw: v.yaw - 360 * Math.round((v.yaw - yaw) / 360) });
function mix(a: View, b: View, k: number): View {
  const m = (x: number, y: number) => MathUtils.lerp(x, y, k);
  return {
    position: a.position.map((p, i) => m(p, b.position[i]!)) as unknown as V3, yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch),
    fov: fovOf(m(zoom(a.fov), zoom(b.fov))), blur: m(a.blur, b.blur), sharp: Math.exp(m(Math.log(a.sharp), Math.log(b.sharp))),
  };
}
export const driftAt = ({ from, to, sec }: Drift, t: number): View => mix(from, to, MathUtils.smootherstep(t, 0, sec));
export function poseOf({ position, yaw, pitch, fov, blur, sharp }: View): Pose {
  const [x, y, z] = position, a = yaw * RAD, b = pitch * RAD;
  return { position, target: [x + sharp * Math.sin(a) * Math.cos(b), y + sharp * Math.sin(b), z - sharp * Math.cos(a) * Math.cos(b)], fov, blur, sharp };
}

/** `start`: Bild vor der ersten Ansicht, `t` auf der Zeit des Gleitens. Bewegt es sich noch, läuft es unter ihr aus. */
export function createGlide(start: View | ((t: number) => View)) {
  type Layer = { at(t: number): View; born: number; sec: number };
  let layers: Layer[] = [{ at: typeof start === "function" ? start : () => start, born: 0, sec: 0 }];
  const share = ({ born, sec }: Layer, t: number) => (sec ? MathUtils.smootherstep(t, born, born + sec) : Number(t >= born));
  const viewAt = (t: number) => layers.slice(1).reduce<View>((view, layer) => mix(view, layer.at(t - layer.born), share(layer, t)), layers[0]!.at(t - layers[0]!.born));
  return {
    viewAt,
    /** Ist vom Bild am Anfang nichts mehr zu sehen? */
    covered: (t: number) => share(layers.at(-1)!, t) === 1 && layers.length > 1,
    /** Ab `t` gilt `path`. Ohne `sec` richtet sich die Dauer nach Weg und Drehung, 0 ist ein Schnitt. Wer schneller weiterklickt als `APART`, überspringt Ansichten. Zurück kommen Beginn und Dauer des Übergangs. */
    go(t: number, path: Path, sec?: number): { born: number; sec: number } {
      const own = typeof path === "function" ? path : (at: number) => driftAt(path, at), first = own(0), yaw = viewAt(t).yaw, off = near(first, yaw).yaw - first.yaw;
      const at = (s: number) => { const v = own(s); return { ...v, yaw: v.yaw + off }; };
      layers = layers.filter((l) => l.born <= t);
      const born = layers.length > 1 && sec !== 0 ? Math.max(t, layers.at(-1)!.born + APART) : t, last = layers.at(-1)!, from = [viewAt(t), last.at(born - last.born)];
      const most = (of: (v: View) => number) => Math.max(...from.map(of)), { position, pitch } = first, aim = first.yaw + off;
      const far = most((v) => Math.hypot(...v.position.map((p, i) => p - position[i]!))), pan = most((v) => Math.abs(v.yaw - aim)), tilt = most((v) => Math.abs(v.pitch - pitch));
      const kept = layers.slice(Math.max(0, layers.findLastIndex((l) => share(l, t) === 1))), grow = (long: number) => { layers = [...kept, { at, born, sec: long }]; return long; };
      let long = grow(sec ?? Math.max(LEAST, Math.sqrt((5.8 * far) / PULL), (1.9 * pan) / PAN, (1.9 * tilt) / TILT));
      for (let i = 0; sec === undefined && i < TRIES && !isCalm(calmOf((s) => poseOf(viewAt(s)), born, born + long)); i++) long = grow(long * LONGER);
      return { born, sec: long };
    },
  };
}
export type Glide = ReturnType<typeof createGlide>;
