// Hauptlicht je Raum: die eine Lampe mit Schatten, an der auch Lichtbahnen und Kontaktschatten hängen. Es entsteht beim
// ersten Fragen, damit die Bildkette es bekommt, bevor `features/light` startet. Danach ist es immer dasselbe Objekt, und
// die Lampenliste des Raums enthält genau dieses.
import { SpotLight } from "three/webgpu";
import type { ShadowLamp } from "./borrowedShadow.ts";
import { buildLight } from "./rig.ts";
import { litRooms } from "./rooms.ts";
import type { Extras } from "./shared.ts";

/** Beginn der Schattenkarte eines Kegels im Dunst (m), kurz vor den Torblenden. Eine Lampe mit `near` behält ihren eigenen. */
const NEAR = 0.2;
const lamps = new Map<string, ShadowLamp>();

/** Wirft für Räume ohne eigene Lichtwerte. Welche es gibt, sagt `mainLightRooms`. */
export function mainLight(room: string): ShadowLamp {
  let lamp = lamps.get(room);
  if (!lamp) {
    const values = litRooms().find((r) => r.room === room), spec = values?.lights.find((l) => l.shadow);
    if (!spec) throw new Error(`light.main-missing: Raum „${room}“ hat noch kein Hauptlicht. Es gibt eins in: ${mainLightRooms().join(", ")}`);
    lamps.set(room, (lamp = buildLight(spec) as ShadowLamp));
    // Dunst steht nur, wo die Schattenkarte hinreicht. Sie beginnt sonst einen halben Meter vor der Lampe, und der Strahl hinge
    // frei in der Luft. Näher heißt gröbere Tiefe, `bias` geht mit.
    if (lamp instanceof SpotLight && values!.picture.godrays > 0 && (spec as Extras).near === undefined) { lamp.shadow.camera.near = NEAR; lamp.shadow.bias *= NEAR / 0.5; }
  }
  return lamp;
}
/** Der Raum geht und gibt seine Lampe samt Schattenkarte her. Nur ohne feste Plätze nötig, sonst gehört die Karte dem Platz. */
export function forgetMainLight(room: string): void { lamps.delete(room); }
export const mainLightRooms = (): string[] => litRooms().filter((r) => r.lights.some((l) => l.shadow)).map((r) => r.room);
