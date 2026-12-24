// Ein Ort, an dem Figuren stehen: ein Raum des Spiels (roomPlace.ts) oder das Studio (studioPlace.ts).
import type { PerspectiveCamera, Scene, Vector3, WebGPURenderer } from "three/webgpu";
import type { Settings } from "../app/settings.ts";
import type { LoadedAsset } from "../world/assets.ts";
import type { NightLook } from "../world/nightLook.ts";
import type { View } from "./address.ts";
import type { Body } from "./body.ts";
import type { Entry } from "./roster.ts";

export type Report = (share: number, text: string) => void;
export type PlaceInput = {
  renderer: WebGPURenderer; camera: PerspectiveCamera; settings: Settings; night: NightLook;
  /** Alle Figuren stehen von Anfang an unsichtbar da, dann stockt kein Wechsel. */
  figures: readonly { entry: Entry; asset: LoadedAsset }[];
  report: Report;
};

export type Place = {
  scene: Scene;
  bodies: ReadonlyMap<string, Body>;
  /** Drehung um y in der Welt, mit der eine Figur zur Kamera blickt */
  front: number;
  /** Punkt des Grundrisses (Einheiten des Spiels) → Welt, auf dem Boden. Ohne Angabe der Platz des Raums. */
  spot(at: View["at"]): Vector3;
  planOf(at: Vector3): [number, number];
  /** Weg von einem Ort zum anderen, `undefined`: dort kann man nicht stehen */
  path(from: Vector3, to: Vector3): Vector3[] | undefined;
  /** Zeichnet. `distance`: Abstand der Kamera zur Figur */
  frame(dt: number, time: number, distance: number): void;
  /** Übernimmt geänderte Grafikwerte */
  refine(): void;
  resize(width: number, height: number): void;
  dispose(): void;
};
