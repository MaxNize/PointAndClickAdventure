// Bewegungen eines Raums (world3d, `phases` und `motions`) ohne three und ohne Browser: Zeit hinein, Abweichung je Knoten
// von seiner Ruhelage heraus. Alles Gekoppelte rechnet aus demselben Winkel, deshalb greifen Zähne in jedem Augenblick.
import { createFlywheel, createSpring, type Flywheel, type Spring } from "./flywheel.ts";
import { gaugesOf } from "./gauge.ts";
import { createLeads, type PhaseLead } from "./leads.ts";
import type { LedKeys } from "./timingSchema.ts";
import type { Ease, Motion, MotionOf, Pose, Room3D } from "./schema.ts";

/** Abweichung von der Ruhelage: Verschiebung in Metern, Drehung in Bogenmaß (Reihenfolge XYZ), Faktor, dazu Faktor nur für die Höhe. */
export type NodeOffset = { x: number; y: number; z: number; rx: number; ry: number; rz: number; scale: number; sy: number };
export const REST: Readonly<NodeOffset> = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, sy: 1 };

const RAD = Math.PI / 180;

/** Kurven wie in der Engine (GSAP power1), damit Keyframes aus room.json gleich aussehen. */
const EASE: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) ** 2,
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2),
};

/** Wert einer Kurve beim Anteil `t` (0 bis 1) einer Umdrehung. Nach dem letzten Punkt gilt dessen Wert. */
export function sampleKeys(keys: MotionOf<"cycle">["keys"], t: number): number {
  const i = keys.findIndex((k) => k[0] > t);
  if (i < 0) return keys.at(-1)![1];
  const [from, to] = [keys[i - 1]!, keys[i]!];
  return from[1] + (to[1] - from[1]) * EASE[to[2] ?? "linear"]((t - from[0]) / (to[0] - from[0]));
}

/** Fester Startwinkel je Name, damit gleiche Pendel nebeneinander nicht im Gleichschritt schwingen. */
export const seedOf = (name: string) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;

/** Gleichmäßiges Pulsieren, Faktor 1 − depth bis 1. */
export const pulseAt = ({ hz, depth }: { hz: number; depth: number }, t: number, seed = 0) =>
  1 - depth * (0.5 - 0.5 * Math.cos(2 * Math.PI * (hz * t + seed)));

/** Unruhiges Flackern, Faktor 1 − depth bis 1. Gleiche Zeit und gleicher Name ergeben denselben Wert, so bleiben Glut und Licht im Takt. */
export function flickerAt({ hz, depth }: { hz: number; depth: number }, t: number, seed = 0) {
  const a = 2 * Math.PI * (hz * t + seed);
  const wave = 0.5 * Math.sin(a) + 0.3 * Math.sin(a * 2.27 + 1.3) + 0.2 * Math.sin(a * 4.13 + 4.1);
  return 1 - depth * (0.5 - 0.5 * wave);
}

/** `epoch` ändert sich, wenn die Phase springt: Wer Schläge zählt, übergeht dieses Bild. */
export type PhaseState = { turns: number; level: number; epoch: number };

export type MotionSystem = {
  /** Bewegung, deren Schwungrad eine andere mitdreht: `geared` → … → `spin`. Alle anderen treiben sich selbst. */
  root(motion: string): string;
  setPhase(phase: string, on: boolean, t: number, snap?: boolean): void;
  /** spin ohne Phase, sway: läuft oder steht. pose: Ziel B oder A. Gekoppelte Bewegungen folgen ihrem Antrieb. */
  setMotion(motion: string, on: boolean, t: number, snap?: boolean): void;
  /** Wert des Kerns für ein `gauge`, alle anderen Bewegungen kennen keinen */
  setGauge(motion: string, value: number, t: number, snap?: boolean): void;
  phase(name: string, t: number): PhaseState;
  /** Ab jetzt sagt `lead` die Umdrehungen dieser Phase, ohne Angabe wieder ihr Schwungrad (leads.ts) */
  steer(phase: string, t: number, lead?: () => PhaseLead, keys?: LedKeys): void;
  /** Fragt jede geführte Phase nach ihrem Stand, einmal je Bild */
  refresh(): void;
  /** Umdrehungen von spin und geared, für Lichter und Klänge, die mitlaufen */
  turns(motion: string, t: number): number;
  /** Schreibt die Summe aller Bewegungen je Knoten nach `out`. Vorhandene Einträge werden wiederverwendet. */
  apply(t: number, out: Map<string, NodeOffset>): void;
};

/** `calm`: Ist „Bewegung verringern“ an? Wird jedes Bild gefragt, damit Umschalten sofort wirkt. */
export function createMotions({ phases, motions }: Pick<Room3D, "phases" | "motions">, calm: () => boolean = () => false): MotionSystem {
  const wheels = new Map<string, Flywheel>(Object.entries(phases).map(([n, p]) => [n, createFlywheel(p.rpm, p.upSec, p.downSec)]));
  const spins = new Map<string, Flywheel>();
  const springs = new Map<string, Spring>();
  const gauges = gaugesOf(motions, calm);
  for (const [name, m] of Object.entries(motions)) {
    if (m.type === "spin" && m.phase === undefined) spins.set(name, createFlywheel(m.rpm, m.upSec ?? 0, m.downSec ?? 0));
    else if (m.type === "pose") springs.set(name, createSpring(m.hz, m.damping, (m.delayMs ?? 0) / 1000));
    // Die Ausschlagweite eines Pendels wächst und schwindet weich.
    else if (m.type === "sway") springs.set(name, createSpring(0.5, 1));
  }
  const wheel = (name: string) => {
    const w = wheels.get(name);
    if (!w) throw new Error(`Phase „${name}“ gibt es nicht`);
    return w;
  };
  const leads = createLeads((name, t) => wheel(name).turns(t)), /** Phase → Kurven, die statt der eigenen gelten, solange sie geführt wird */ led = new Map<string, LedKeys>();
  /** Umdrehungen für alles, was sich bewegt. `phase()` unten bleibt echt, sonst verlören Klänge ihren Takt. */
  const seenTurns = (name: string, t: number) => { const n = leads.turns(name, t); return phases[name]!.calm === "still" && calm() ? 0 : n; };
  const get = (name: string) => {
    const m = motions[name];
    if (!m) throw new Error(`Bewegung „${name}“ gibt es nicht`);
    return m;
  };
  const root = (name: string): string => {
    const m = get(name);
    return m.type === "geared" ? root(m.from) : name;
  };
  const turns = (name: string, t: number): number => {
    const m = get(name);
    if (m.type === "geared") return turns(m.from, t) * m.ratio + (m.offsetDeg ?? 0) / 360;
    if (m.type !== "spin") return 0;
    return m.phase === undefined ? spins.get(name)!.turns(t) : seenTurns(m.phase, t) * (m.rpm / phases[m.phase]!.rpm);
  };

  const keysOf = (name: string, m: MotionOf<"cycle">) => led.get(m.phase)?.[name] ?? m.keys;
  function addTo(o: NodeOffset, name: string, m: Motion, t: number) {
    switch (m.type) {
      case "spin": case "geared": {
        // Nur der Bruchteil zählt, sonst verlöre der Winkel nach Stunden an Genauigkeit.
        const n = turns(name, t);
        o.rz += (n - Math.floor(n)) * 2 * Math.PI;
        break;
      }
      case "cycle": {
        const n = seenTurns(m.phase, t), value = sampleKeys(keysOf(name, m), n - Math.floor(n));
        if (m.channel === "sy") o.sy *= value;
        else o[m.channel] += value * (m.channel === "x" || m.channel === "y" ? 1 : RAD);
        break;
      }
      case "sway": o.rz += m.deg * RAD * springs.get(name)!.value(t) * Math.sin(2 * Math.PI * (t / m.sec + seedOf(name))); break;
      case "pose": addPose(o, m.a, m.b, springs.get(name)!.value(t)); break;
      case "gauge": { const at = gauges.get(name)!.pose(t); addPose(o, at, at, 0); break; }
    }
  }

  return {
    root, turns,
    setPhase: (name, on, t, snap) => wheel(name).set(on, t, snap),
    setMotion(name, on, t, snap) {
      spins.get(name)?.set(on, t, snap);
      springs.get(name)?.set(on ? 1 : 0, t, snap);
    },
    setGauge: (name, value, t, snap) => gauges.get(name)?.set(value, t, snap),
    phase: (name, t) => ({ turns: leads.turns(name, t), level: wheel(name).level(t), epoch: leads.epoch(name) }),
    steer(phase, t, lead, keys) { leads.steer(phase, t, lead); if (lead && keys) led.set(phase, keys); else led.delete(phase); },
    refresh: leads.refresh,
    apply(t, out) {
      for (const o of out.values()) Object.assign(o, REST);
      for (const [name, m] of Object.entries(motions)) {
        let o = out.get(m.node);
        if (!o) out.set(m.node, (o = { ...REST }));
        addTo(o, name, m, t);
      }
    },
  };
}

/** Zwischenlage von A (s = 0) nach B (s = 1). Die Feder darf darüber hinausschwingen. */
function addPose(o: NodeOffset, a: Pose, b: Pose, s: number) {
  for (const c of ["x", "y", "z"] as const) o[c] += (a[c] ?? 0) + ((b[c] ?? 0) - (a[c] ?? 0)) * s;
  for (const c of ["rx", "ry", "rz"] as const) o[c] += ((a[c] ?? 0) + ((b[c] ?? 0) - (a[c] ?? 0)) * s) * RAD;
  for (const c of ["scale", "sy"] as const) o[c] *= (a[c] ?? 1) + ((b[c] ?? 1) - (a[c] ?? 1)) * s;
}
