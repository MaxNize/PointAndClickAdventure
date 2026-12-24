// Gebackenes Licht mitten im Raum, für Dampf und Rauch: Sie haben keine Fläche und kein Material mit Messpunkten, brauchen
// aber dieselbe Umgebung. Ohne sie waren sie in Räumen mit Lichtdatei schwarz, sobald keine Lampe in Echtzeit sie traf.
import type { Color, Object3D, Vector3 } from "three/webgpu";
import { sampleProbes, type ProbeRoom } from "./probes.ts";

const rooms = new WeakMap<Object3D, ProbeRoom>(), got = new Float32Array(6);

/** Macht das Licht eines Raums an seiner Gruppe verfügbar. Gibt die Abmeldung zurück. */
export function openAir(room: ProbeRoom): () => void {
  rooms.set(room.group, room);
  return () => { if (rooms.get(room.group) === room) rooms.delete(room.group); };
}

/** Addiert das gebackene Licht am Punkt `at` (raumlokal) als Leuchtdichte. Ohne Lichtdatei bleibt `out`, wie es ist. */
export function addAir(group: Object3D, at: Vector3, out: Color): void {
  const room = rooms.get(group);
  if (!room) return;
  sampleProbes(room.file, room.mixer.weights(), at, true, got);
  out.r += got[0]! / Math.PI; out.g += got[1]! / Math.PI; out.b += got[2]! / Math.PI;
}
