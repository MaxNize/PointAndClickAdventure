// Vertrag zwischen der Bühne und den Ordnern unter src/features (laufzeit.md, „Signaturen“). `src/features/<name>/index.ts` exportiert
// eine Funktion `Feature` als Vorgabe, sie bekommt diesen Kontext.
import type { PerspectiveCamera, Scene, Vector3, WebGPURenderer } from "three/webgpu";
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { Verb } from "@engine/core/interaction/targets.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { Settings } from "../app/settings.ts";
import type { LoadedLight } from "../render/baked/loadLights.ts";
import type { SwayValues } from "../render/grade.ts";
import type { Pipeline, PipelineHooks } from "../render/pipeline.ts";
import type { ActorView } from "./actors.ts";
import type { PhaseHit } from "./drives.ts";
import type { Passage } from "./passageSchema.ts";
import type { Stage } from "./stage.ts";

export type SceneEvents = {
  /** Lio steht am Ziel und greift zu: `use`, `take`, `open` oder ein Gegenstand (`item`) */
  interactionStarted: { target: string; verb?: Verb; item?: string };
  /** Raumwechsel: Fahrt durch die Tür, mit `passage` Blende oder Schnitt ohne Tür. Bei `threshold` ist der neue Raum der aktive. */
  transit: { phase: "start" | "threshold" | "end"; from: string; to: string; passage?: Passage };
  phaseHit: PhaseHit;
  footstep: { actor: string; foot: "l" | "r"; world: Vector3 };
  /** Die Auffaltung ist vorbei */
  introDone: Record<string, never>;
};

/** Wünsche an das Bild. `sway` und `light` schreibt features/mood, alles andere nur features/director. Die Bildkette liest. */
export type ViewState = {
  focusDistance: number;
  blur: number;
  /** Belichtung der Regie (Blenden), malgenommen mit `light` */
  exposure: number;
  /** Belichtung des Raums aus `look.picture` */
  light: number;
  /** Balken oben und unten, 0 bis 1 */
  letterbox: number;
  /** Schwanken der Kamera, führt features/director aus */
  sway: SwayValues;
};

export type FrameTime = {
  /** Sekunden seit dem letzten Bild, 0 bei angehaltener Szene */
  dt: number;
  /** Sekunden seit Beginn der Szene. Läuft während der Türfahrt weiter, anders als die Uhr des Kerns. */
  time: number;
};

export type WorldContext = {
  host: RuntimeHost;
  stage: Stage;
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGPURenderer;
  pipeline: PipelineHooks & Pick<Pipeline, "sceneDepth" | "scenePass" | "controls">;
  settings: Settings;
  events: EventBus<SceneEvents>;
  view: ViewState;
  /** Gebackenes Licht je Raum, leer mit `licht=alt` */
  baked: ReadonlyMap<string, LoadedLight>;
  /** Akteur wie im Kern: `player`, `figur-kolben`. Ohne `room` im aktiven Raum. */
  actor(key: string, room?: string): ActorView | undefined;
};

/** Arbeit in Portionen, je Bild eine. `next` gibt `false`, sobald nichts mehr zu tun ist. */
export type Portions = { next(): boolean };
export type Feature = (ctx: WorldContext) => {
  update?(t: FrameTime): void;
  /** Alle Programme des Raums stehen, gezeigt wird er erst nach dieser Arbeit (warmup.ts). */
  warmed?(room: string): Portions | undefined;
  /** true, solange keine weiteren Räume übersetzen dürfen, weil sonst das Bild stockte (Eröffnung). Wartet jemand vor einer Tür, übersetzt deren Raum trotzdem (warmup.ts). */
  quiet?(): boolean;
  dispose(): void;
};
