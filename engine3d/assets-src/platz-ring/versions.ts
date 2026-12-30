// Gemaltes am Platz, das am Tag je Farbwelt anders aussieht: Silber in Kapitel 1, Schwefelgelb in Kapitel 2.
import type { Object3D } from "three";
import type { Kit } from "../kit/types.ts";

export type Day = "tag" | "schwefel";
/**
 * Ein Teil mit seinen Fassungen. Den Prolog spielt niemand auf dem Platz, der Vertrag verlangt seine Fassung trotzdem: Sie bleibt leer, sonst
 * läge die ganze Mauer ein drittes Mal in der Datei. Silber steht vorn, es gilt also auch ohne Farbwelt.
 */
export const days = (kit: Kit, part: string, scene: (day: Day) => Object3D[]): Object3D =>
  kit.part(part, kit.palette("albedo", ...scene("tag")), kit.palette("citrinitas", ...scene("schwefel")), kit.palette("nigredo"));
