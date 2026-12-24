// Vorrat an Teilchen, gezeichnet in einem Aufruf. Der Hauptprozessor schreibt ein Teilchen nur bei der Geburt und beim
// Aufprall, dazwischen rechnet das Vertex-Programm Lage und Farbe aus der Zeit. Der Vorrat ist ein Ring: Ist er voll,
// ersetzt das neue Teilchen das älteste.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Material } from "three/webgpu";
import { attribute } from "three/tsl";
import type { Leg } from "./ballistics.ts";

/** Viereck mit Ecken −1 … 1, `steps` Unterteilungen in x für gebogene Streifen */
export function quad(steps = 1): BufferGeometry {
  const g = new BufferGeometry(), points: number[] = [], index: number[] = [];
  for (let i = 0; i <= steps; i++) points.push((2 * i) / steps - 1, -1, 0, (2 * i) / steps - 1, 1, 0);
  for (let i = 0; i < steps; i++) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(index);
  return g;
}

export type Particle = Leg & { birth: number; life: number; size: number; /** Zufallszahl 0 bis 1 */ seed: number; /** frei je Effekt */ kind?: number };

/** Namen der Attribute im Programm, je vier Zahlen */
export const particleData = () => ({
  /** Lage am Anfang des Abschnitts, w: dessen Zeit */
  leg: attribute<"vec4">("aLeg", "vec4"),
  /** Geschwindigkeit dort, w: Größe in m */
  motion: attribute<"vec4">("aMotion", "vec4"),
  /** x Geburt, y Lebensdauer, z Zufall, w frei */
  life: attribute<"vec4">("aLife", "vec4"),
});

export type Pool = {
  mesh: Mesh;
  /**
   * `later` sind die Flugabschnitte nach jedem Aufprall. Sie gelten nur diesem Teilchen: Hat bis dahin ein neues seinen
   * Platz, verfallen sie. So kann auch ein Raum, der nach einer Pause wiederkommt, nichts Altes umlenken.
   */
  spawn(p: Particle, later?: readonly Leg[]): void;
  /** Einmal je Bild, nach allen `spawn`: lenkt an fälligen Aufprällen um und blendet den Vorrat aus, wenn nichts mehr lebt. */
  update(time: number): void;
  dispose(): void;
};

export function createPool(capacity: number, material: Material, shape: BufferGeometry = quad()): Pool {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(shape.getIndex());
  geometry.setAttribute("position", shape.getAttribute("position"));
  const make = (name: string) => {
    const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const leg = make("aLeg"), motion = make("aMotion"), life = make("aLife");
  for (let i = 0; i < capacity; i++) life.setXYZW(i, -1e6, 1e-3, 0, 0);
  geometry.instanceCount = 1; // für das erste Bild, damit das Programm schon beim Start übersetzt wird
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; // die Lage steht nur im Programm
  /** Aufprälle, die noch kommen, und das wievielte Teilchen gerade auf jedem Platz sitzt */
  const bounces: { slot: number; owner: number; leg: Leg }[] = [];
  let born = 0;
  const owners = new Float64Array(capacity);
  let next = 0, used = 1, lastDeath = -Infinity, started = false;
  const setLeg = (i: number, { t, p, v }: Leg) => {
    leg.setXYZW(i, ...p, t);
    motion.setXYZ(i, ...v);
    leg.needsUpdate = motion.needsUpdate = true;
  };
  return {
    mesh,
    spawn(p, later = []) {
      const i = next;
      next = (next + 1) % capacity;
      used = Math.max(used, i + 1);
      motion.setW(i, p.size);
      life.setXYZW(i, p.birth, p.life, p.seed, p.kind ?? 0);
      life.needsUpdate = true;
      setLeg(i, p);
      lastDeath = Math.max(lastDeath, p.birth + p.life);
      owners[i] = ++born;
      for (const l of later) bounces.push({ slot: i, owner: born, leg: l });
    },
    update(time) {
      if (bounces.length) {
        bounces.sort((a, b) => a.leg.t - b.leg.t);
        const wait = bounces.findIndex((b) => b.leg.t > time), due = bounces.splice(0, wait < 0 ? bounces.length : wait);
        for (const b of due) if (owners[b.slot] === b.owner) setLeg(b.slot, b.leg);
      }
      geometry.instanceCount = used;
      mesh.visible = !started || time < lastDeath;
      if (time >= lastDeath) { next = 0; used = 1; }
      started ||= time > 0;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
