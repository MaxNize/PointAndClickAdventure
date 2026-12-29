// Licht für alles, was sich bewegt oder keine eigenen Werte hat: Türen, Pressenteile, Figuren, Gegenstände, Graukästen. Es
// kommt aus dem Gitter der Messpunkte, wird auf der CPU gemischt und steht als Uniform am Objekt. Unten und oben getrennt,
// damit eine Figur an den Füßen dunkler sein kann als am Kopf.
import { Box3, MathUtils, Matrix4, Vector3, type Mesh, type Object3D, type Vector4 } from "three/webgpu";
import { isRoomMaterial } from "../../materials/roomMaterial.ts";
import { PROBE_WIDTH, type LightFile } from "./lightFile.ts";
import { probeSlot, type ProbeSlot } from "./sample.ts";
import { LEAST, shape } from "./shape.ts";

// Je Bild für jedes bewegte Objekt: Hier entstehen keine Listen, sonst muss der Speicher ständig aufgeräumt werden.
const low = [0, 0, 0], part = [0, 0, 0], total = new Float64Array(7);
/** Licht eines Raums an einem Punkt: Farbe (3) und Leuchtdichte · Richtung (3), raumlokal. `direct`: samt dem direkten Licht der ganz gebackenen Lampen. */
export function sampleProbes({ probes: { min, count, spacing }, probeData }: Pick<LightFile, "probes" | "probeData">, weights: readonly number[], point: Vector3, direct: boolean, out: Float32Array): Float32Array {
  for (let k = 0; k < 3; k++) { const at = MathUtils.clamp((point.getComponent(k) - min[k]!) / spacing, 0, count[k]! - 1); low[k] = Math.min(count[k]! - 2, Math.floor(at)); part[k] = at - low[k]!; }
  out.fill(0);
  for (let c = 0; c < 8; c++) {
    let w = 1, index = 0;
    for (let k = 2; k >= 0; k--) { const up = (c >> k) & 1; w *= up ? part[k]! : 1 - part[k]!; index = index * count[k]! + low[k]! + up; }
    if (w > 0) for (let l = 0; l < probeData.length; l++) { const data = probeData[l]!; for (let i = 0; i < 6; i++) out[i]! += w * weights[l]! * (data[index * PROBE_WIDTH + i]! + (direct ? data[index * PROBE_WIDTH + 6 + i]! : 0)); }
  }
  return out;
}

/** Licht einer Wand → Farbe `C` und Hauptrichtung `R` (shape.ts), so wie der Mischer es für Ecken und Karte rechnet */
export function wallLight(layers: readonly (readonly number[])[], weights: readonly number[], out: Float32Array): Float32Array {
  total.fill(0);
  for (let i = 0; i < layers.length; i++) { const l = layers[i]!; for (let c = 0; c < l.length; c++) total[c]! += weights[i]! * l[c]!; }
  const r = total[0]!, g = total[1]!, b = total[2]!, x = total[3]!, y = total[4]!, z = total[5]!, all = total[6]!, k = 1 / Math.max(all, 1e-6), far = Math.hypot(x, y, z) * k, length = Math.min(0.98, far);
  const keep = 1 / Math.max(LEAST, shape(length, Math.min(1, ((0.2126 * r + 0.7152 * g + 0.0722 * b) * k) / Math.max(length, 1e-3)))), pull = far > 0 ? (k * length) / far : 0;
  out[0] = r * keep; out[1] = g * keep; out[2] = b * keep; out[3] = x * pull; out[4] = y * pull; out[5] = z * pull;
  return out;
}

export type ProbeRoom = { file: Pick<LightFile, "probes" | "probeData" | "doors">; mixer: { weights(): readonly number[]; readonly version: number }; group: Object3D; /** Grundriss, raumlokal in Metern, konvex. Ohne ihn gilt der Kasten des Gitters: Bei der runden Rotunde ragte er in die Nachbarräume. */ outline?: readonly (readonly [number, number])[] };
type Target = { root: Object3D; slot: ProbeSlot; rooms: readonly ProbeRoom[]; direct: boolean; /** Raumlokal am Objekt, unten und oben */ low: Vector3; high: Vector3; /** Asset einer Tür. Sie nimmt das Licht der Wand daneben. */ door?: string; /** Raum, dessen Licht gilt, der davor und der Übergang 0 bis 1. −1: noch keiner */ room: ProbeRoom | undefined; before: ProbeRoom | undefined; blend: number; seen: Matrix4; version: number; /** Hing beim Eintragen in der Szene */ placed: boolean };
export type ProbeLight = { /** Trägt ein Objekt und alles darunter ein. */ add(root: Object3D, options: { rooms: readonly ProbeRoom[]; direct: boolean; door?: string }): void; /** Einmal je Bild, rechnet nur, was sich bewegt hat. `active`: Raum, in dem gespielt wird, sein Licht gilt für Türen. */ update(active: Object3D, dtSec?: number): void; /** Vor `update`, aber nur im Bild eines Sprungs (leap.ts): Weltmatrizen rechnet sonst erst das Zeichnen, und ein Teil stünde ein Bild lang im Licht seines alten Orts. In jedem Bild kostete es über alle Teile und ihre Eltern Zeit. */ place(): void; /** Der Raum ist gegangen und steht in keiner gemeinsamen Liste `rooms` mehr. Was ihn noch nennt, gehörte ihm und fällt weg, alles andere sucht sich neu einen Raum. */ drop(room: ProbeRoom): void; dispose(): void };

/** Über diese Strecke außerhalb des Gitters geht gebackenes Licht in Grundlicht über (m). */
const FADE = 0.8;
/** Der Wechsel zum Licht des neuen Raums dauert so lange wie beim Figurenlicht (s). */
const BLEND = 0.6;
/** So viel näher (m) muss ein anderer Raum sein, sonst pendelte es auf der Schwelle. */
const CLOSER = 0.1;
/** Zahlen eines Raums an einem Objekt: Gewicht, dann Farbe und Richtung, unten und oben */
const VALUES = 13;
const shown = (o: Object3D): boolean => { for (let at: Object3D | null = o; at; at = at.parent) if (!at.visible) return false; return true; };
const luminance = (v: Float32Array) => 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;

export function createProbeLight(): ProbeLight {
  const targets: Target[] = [], point = new Vector3(), dir = new Vector3(), inverse = new Matrix4(), turn = new Matrix4(), got = new Float32Array(6);
  const outside = ({ outline, file: { probes: { min, count, spacing } } }: ProbeRoom, p: Vector3) => {
    let most = outline ? beyond(outline, p.x, p.z) : -Infinity;
    for (let k = 0; k < 3; k++) if (!outline || k === 1) { const v = p.getComponent(k); most = Math.max(most, min[k]! - v, v - min[k]! - (count[k]! - 1) * spacing); }
    return most;
  };
  const distance = (t: Target, r: ProbeRoom) => outside(r, point.copy(t.high).applyMatrix4(t.root.matrixWorld).applyMatrix4(inverse.copy(r.group.matrixWorld).invert()));
  const nearest = (t: Target) => {
    let best = t.room, off = best ? distance(t, best) - CLOSER : Infinity;
    for (const r of t.rooms) { const d = distance(t, r); if (d < off) { off = d; best = r; } }
    return best;
  };
  const current = new Float32Array(VALUES), former = new Float32Array(VALUES);
  const valuesOf = (t: Target, room: ProbeRoom | undefined, out: Float32Array): Float32Array => {
    out.fill(0);
    if (!room) return out;
    // Eine Tür steckt in der Wand, oft mit einem halben Meter Laibung. Bei ihr entscheidet der Raum, nicht der Abstand.
    out[0] = t.door !== undefined ? 1 : 1 - MathUtils.smoothstep(distance(t, room) - 0.4, 0, FADE);
    if (out[0] <= 0) return out;
    inverse.copy(room.group.matrixWorld).invert(); turn.extractRotation(room.group.matrixWorld);
    const wall = t.door === undefined ? undefined : room.file.doors.find((d) => d.asset === t.door);
    for (let i = 0; i < 2; i++) {
      const end = i ? t.high : t.low;
      let k = 1;
      if (wall) wallLight(i ? wall.high : wall.low, room.mixer.weights(), got);
      else { sampleProbes(room.file, room.mixer.weights(), point.copy(end).applyMatrix4(t.root.matrixWorld).applyMatrix4(inverse), t.direct, got); k = 1 / Math.max(1e-6, luminance(got)); }
      dir.set(got[3]! * k, got[4]! * k, got[5]! * k).applyMatrix4(turn).clampLength(0, 0.98);
      for (let c = 0; c < 3; c++) { out[1 + i * 6 + c] = got[c]!; out[4 + i * 6 + c] = dir.getComponent(c); }
    }
    return out;
  };
  const put = (v: Vector4, from: Float32Array, at: number) => { v.x = from[at]!; v.y = from[at + 1]!; v.z = from[at + 2]!; };
  const apply = (t: Target) => {
    const { low, high, lowDirection, highDirection } = t.slot, y = (end: Vector3) => point.copy(end).applyMatrix4(t.root.matrixWorld).y, bottom = y(t.low);
    high.w = bottom; lowDirection.w = 1 / Math.max(0.05, y(t.high) - bottom);
    const now = valuesOf(t, t.room, current), s = MathUtils.smoothstep(t.blend, 0, 1);
    // Das Gewicht steckt im Licht: Wo ein Raum nicht gilt, zählt auch seine Farbe nicht.
    if (s < 1) { const old = valuesOf(t, t.before, former), wa = s * now[0]!, wb = (1 - s) * old[0]!, all = wa + wb; now[0] = all; if (all > 0) for (let i = 1; i < VALUES; i++) now[i] = (wa * now[i]! + wb * old[i]!) / all; }
    low.w = now[0]!;
    put(low, now, 1); put(lowDirection, now, 4); put(high, now, 7); put(highDirection, now, 10);
  };
  /** Vergisst Ziele. Sie kommen nie wieder: Kehrt ein Raum zurück, sind es neue Netze. */
  const forget = (gone: (t: Target) => boolean) => {
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i]!;
      if (!gone(t)) continue;
      t.root.traverse((o) => { if (o.userData.probe === t.slot) delete o.userData.probe; });
      targets.splice(i, 1);
    }
  };
  return {
    add(root, { rooms, direct, door }) {
      root.updateWorldMatrix(true, true);
      const slot = probeSlot(), box = new Box3(), part = new Box3(), back = new Matrix4().copy(root.matrixWorld).invert();
      let used = false;
      root.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh || o.userData.baked || o.userData.probe || ![mesh.material].flat().some(isRoomMaterial)) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const own = (mesh as Mesh & { boundingBox?: Box3 | null }).boundingBox ?? mesh.geometry.boundingBox!;
        box.union(part.copy(own).applyMatrix4(mesh.matrixWorld).applyMatrix4(back));
        o.userData.probe = slot; used = true;
      });
      if (!used) return;
      const mid = box.getCenter(new Vector3());
      targets.push({ root, slot, rooms, direct, ...(door === undefined ? {} : { door }), room: undefined, before: undefined, blend: -1, low: new Vector3(mid.x, box.min.y + 0.1 * (box.max.y - box.min.y), mid.z), high: new Vector3(mid.x, box.max.y - 0.1 * (box.max.y - box.min.y), mid.z), seen: new Matrix4().makeScale(0, 0, 0), version: -1, placed: root.parent !== null });
    },
    update(active, dtSec = 1) {
      // Figuren, Gegenstände und Türen gehen mit ihrem Raum aus der Szene.
      forget((t) => t.placed && t.root.parent === null);
      for (const t of targets) {
        let version = 0;
        for (const r of t.rooms) version += r.mixer.version;
        const moved = !t.seen.equals(t.root.matrixWorld), first = t.blend < 0;
        const goal = t.door !== undefined ? t.rooms.find((r) => r.group === active) : moved ? nearest(t) : t.room, change = first || goal !== t.room;
        if (change) { t.before = t.room; t.room = goal; t.blend = first ? 1 : 0; }
        const blending = t.blend < 1;
        if (!moved && !change && !blending && t.version === version) continue;
        if (blending) t.blend = Math.min(1, t.blend + dtSec / BLEND);
        t.version = version; t.seen.copy(t.root.matrixWorld);
        apply(t);
      }
    },
    place() { for (const { root } of targets) if (shown(root)) root.updateWorldMatrix(true, false); },
    drop(room) {
      forget((t) => t.rooms.includes(room));
      for (const t of targets) {
        if (t.room === room) { t.room = t.before = undefined; t.blend = -1; }
        if (t.before === room) { t.before = undefined; t.blend = 1; }
        t.version = -1;
      }
    },
    dispose() { forget(() => true); },
  };
}

/** Abstand (m) zu einem konvexen Grundriss, innen negativ. Vor einer Ecke etwas zu klein, das genügt hier. */
export function beyond(ring: readonly (readonly [number, number])[], x: number, z: number): number {
  let area = 0, most = -Infinity;
  for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; area += a[0] * b[1] - b[0] * a[1]; }
  for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; most = Math.max(most, (((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)) * Math.sign(area)); }
  return most;
}
