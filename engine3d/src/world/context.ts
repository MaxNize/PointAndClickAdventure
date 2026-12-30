// Vertrag zwischen der Bühne und den Ordnern unter src/features (laufzeit.md, „Signaturen“). `src/features/<name>/index.ts` exportiert
// eine Funktion `Feature` als Vorgabe, sie bekommt diesen Kontext.
import type { PerspectiveCamera, Scene, Vector3, WebGPURenderer } from "three/webgpu";
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { Verb } from "@engine/core/interaction/targets.ts";
import type { FloorMaps } from "../app/floorMirror.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { Settings } from "../app/settings.ts";
import type { LoadedLight } from "../render/baked/loadLights.ts";
import type { SwayValues } from "../render/grade.ts";
import type { Pipeline, PipelineHooks } from "../render/pipeline.ts";
import type { ActorView } from "./actors.ts";
import type { PhaseHit } from "./drives.ts";
import type { HeldPlaces } from "./held.ts";
import type { Passage } from "./passageSchema.ts";
import type { Stage, StageRoom } from "./stage.ts";

export type SceneEvents = {
  /** Lio steht am Ziel und greift zu: `use`, `take`, `open` oder ein Gegenstand (`item`) */
  interactionStarted: { target: string; verb?: Verb; item?: string };
  /** Raumwechsel: Fahrt durch die Tür, mit `passage` Blende oder Schnitt statt einer Fahrt. Bei `threshold` ist der neue Raum der aktive. `wait` kommt nur vor einer Blende, wenn der neue Raum noch lädt: Der alte steht still und bleibt hell, bis `start` folgt. */
  transit: { phase: "wait" | "start" | "threshold" | "end"; from: string; to: string; passage?: Passage };
  phaseHit: PhaseHit;
  /** Klang eines Schritts, am Ort der Figur */
  footstep: { actor: string; foot: "l" | "r"; world: Vector3 };
  /** Eine Sohle liegt nach der Luft ganz auf: ihre Mitte in der Welt und ihre Richtung, 0 zeigt nach +z. Nur Figuren mit Skelett, nie nach einem Sprung. */
  footPlanted: { actor: string; foot: "l" | "r"; at: Vector3; yaw: number };
  /** Die Auffaltung ist vorbei */
  introDone: Record<string, never>;
  /** Nach einer übersprungenen Sequenz schneidet das Bild, und im Raum steht alles am Ziel (features/director/catchUp.ts). Wer selbst noch nachblendet oder nachklingt, ist in diesem Bild auch fertig. */
  caughtUp: Record<string, never>;
};

/** Wünsche an das Bild. `sway`, `light` und `graded` schreibt features/mood, alles andere nur features/director. Die Bildkette liest. */
export type ViewState = {
  focusDistance: number;
  blur: number;
  /** Belichtung der Regie (Blenden), malgenommen mit `light` */
  exposure: number;
  /** Belichtung des Raums aus `look.picture` */
  light: number;
  /** Belichtung der Bildstimmung, nahe 0 ist das Bild schwarz. Ohne Angabe 1 */
  graded?: number;
  /** So lange (s) fährt die Kamera noch durch die Tür, schreibt world/travel.ts. Ohne Fahrt `undefined` */
  rideLeft?: number | undefined;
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
  /** Das Spiel beginnt mit einem Spielstand: Eine Eröffnung gibt es dann nicht. */ resumed?: boolean;
  stage: Stage;
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGPURenderer;
  pipeline: PipelineHooks & Pick<Pipeline, "sceneDepth" | "scenePass" | "controls">;
  settings: Settings;
  events: EventBus<SceneEvents>;
  view: ViewState;
  /** Gebackenes Licht je Raum, leer mit `licht=alt`. `features/light` leert die Datei beim Einsetzen: Kommt ein Raum wieder, muss hier vorher eine frisch geladene liegen. */
  baked: ReadonlyMap<string, LoadedLight>;
  /** Wo der spiegelnde Boden eines Raums nass ist, füllt features/wet */
  floors: FloorMaps;
  /** Wo die Dinge in den Händen gerade sind, schreibt nur features/director */
  held: HeldPlaces;
  /** Akteur wie im Kern: `player`, `figur-kolben`. Ohne `room` im aktiven Raum. */
  actor(key: string, room?: string): ActorView | undefined;
};

/** Arbeit in Portionen, je Bild eine. `next` gibt `false`, sobald nichts mehr zu tun ist. */
export type Portions = { next(): boolean };
/** Was ein Paket für einen Raum hält. `update`: jedes Bild, solange der Raum steht, auch unsichtbar. */
export type RoomPart = { update?(t: FrameTime): void; /** Der Raum geht. Danach hält das Paket nichts mehr von ihm: keine Netze, Zuhörer, Stimmen. */ dispose(): void };
export type Feature = (ctx: WorldContext) => {
  /**
   * Der Raum steht. Einmal je Raum, auch für die vom Start, und wieder, wenn er zurückkommt, dann mit einem neuen `StageRoom`.
   * Alles, was an seinen Netzen und Knoten hängt, gehört hierher und nicht in den Start des Pakets. Lage und Maße eines Raums,
   * der gerade nicht steht, gibt `stage.plan(id)`. Ohne Ergebnis hat das Paket in diesem Raum nichts zu tun.
   * Dauert der Aufbau länger als ein paar Millisekunden, gibt ein Generator nach jedem Stück dessen Namen her, dazwischen laufen
   * Bilder. Er räumt selbst auf, wenn er wirft oder abgebrochen wird (undoable.ts).
   */
  room?(room: StageRoom): RoomPart | Generator<string, RoomPart> | undefined;
  /** Einmal je Bild, nach den `update` der Räume dieses Pakets */
  update?(t: FrameTime): void;
  /** Alle Programme des Raums stehen, gezeigt wird er erst nach dieser Arbeit (warmup.ts). */
  warmed?(room: string): Portions | undefined;
  /** true, solange keine weiteren Räume übersetzen dürfen, weil sonst das Bild stockte (Eröffnung). Wartet jemand vor einer Tür, übersetzt deren Raum trotzdem (warmup.ts). */
  quiet?(): boolean;
  dispose(): void;
};
