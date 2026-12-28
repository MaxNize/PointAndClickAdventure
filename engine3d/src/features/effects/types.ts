// Vertrag eines Effekts. Ein neuer Effekt ist eine Datei mit einer `EffectFactory` und ein Eintrag in registry.ts.
import type { Color, Object3D, Vector3 } from "three/webgpu";
import type { Emitter } from "../../world/schema.ts";
import type { V3 } from "./ballistics.ts";
import type { Shading } from "./shading.ts";
import type { LightSample } from "./lightSample.ts";

/** Alle Lagen und Richtungen raumlokal, in Metern. */
export type EffectHost = {
  name: string;
  emitter: Emitter;
  shading: Shading;
  /** Anteil der Teilchen je Stufe, 1 in „Hoch“ */
  amount: number;
  /** Fester Startwert des Zufalls */
  seed: number;
  /** Innenraum als Kasten */
  room: { min: V3; max: V3 };
  /** Höhe der ersten Fläche senkrecht unter einem Punkt, 0 ohne Fläche. Teuer, einmal fragen und merken. */
  below(point: Vector3): number;
};

export type EffectFrame = {
  time: number;
  /** Zeitraum, dessen Geburten noch fehlen: (since, time]. Nach einer Pause reicht er höchstens `memory` zurück. */
  since: number;
  /** Stärke 0 bis 1, steigt beim Einschalten und fällt beim Ausschalten weich */
  level: number;
  /** Genaue Zeitpunkte der Stöße in diesem Zeitraum */
  hits: readonly number[];
  /** Lage und Richtung des Knotens `emit:<name>` */
  origin: Vector3;
  direction: Vector3;
  /** Licht am Knoten, für Rauch und Dampf */
  light: LightSample;
};

export type Effect = {
  object: Object3D;
  /**
   * „glow“: Durchgang der Effekte nach der Bildkette, weich gegen die Tiefe der Szene. „scene“: im Hauptpass, mit
   * echten Lichtern und Schatten, nur für winzige Teilchen (Begründung in overlay.ts).
   */
  layer: "glow" | "scene";
  /** Nur für „scene“: An dieser Stelle (raumlokal) misst der Raum das Licht ohne Richtung und reicht es als `light.ambient` weiter. */
  air?: Vector3;
  /** So lange lebt ein Teilchen höchstens, in Sekunden. */
  memory: number;
  /** Sekunden, in denen die Stärke steigt und fällt */
  ramp?: { up: number; down: number };
  /** Der Effekt zeigt alles, was das Ersatzteil des Graukastens zeigt, und nimmt dessen Platz ein. */
  replacesGrey?: boolean;
  /** Lichtblitz je Stoß: Helligkeit `age` Sekunden danach, 0 bis 1 */
  flash?: (age: number) => number;
  /**
   * Licht, das wandert oder seine Farbe wechselt: setzt Ort (raumlokal) und Farbe und gibt die Helligkeit 0 bis 1 zurück.
   * Alle Effekte eines Raums mit `lamp` teilen sich eine Lampe, vier Raketen kosten also nicht mehr als eine.
   */
  lamp?: (time: number, out: { position: Vector3; color: Color }) => number;
  update(f: EffectFrame): void;
  dispose(): void;
};

export type EffectFactory = (host: EffectHost) => Effect;
