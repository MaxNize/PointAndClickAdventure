// Was die Bühne (stage.ts) nach außen zeigt: ein Raum, die ganze Bühne und was sie zum Aufbau braucht.
import type { Group, Light, Object3D, Scene } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Room } from "@engine/core/schema/index.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { Library } from "../materials/library.ts";
import type { LoadedAsset } from "./assets.ts";
import type { Changes } from "./changes.ts";
import type { PhaseHit, RoomDrives } from "./drives.ts";
import type { ChangeLook } from "./effects.ts";
import type { RoomFrame } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import type { Seat } from "./seats.ts";
import type { StandardView } from "./standardView.ts";
import type { Walkers } from "./walkers.ts";

/** Lichtgruppe: Raum-ID oder `shared` für alles, was in mehreren Räumen zu sehen ist (Figuren, Türen). */
export type LightGroup = string;

export type StageRoom = {
  id: string;
  /** Raum aus content3d */
  def: Room;
  /** Raum aus world3d */
  world: Room3D;
  frame: RoomFrame;
  view: StandardView;
  /** Alles im Raum, raumlokale Meter */
  group: Group;
  drives: RoomDrives;
  changes: Changes;
  /** Was auf Beinen läuft (docs/vertrag/laufwerk.md) */
  walkers: Walkers;
  /** Knoten mit vollem Namen (`part:rad`) in irgendeinem Asset des Raums, auch in den gemeinsamen Türen */
  node(name: string): Object3D | undefined;
  asset(id: string): LoadedAsset | undefined;
  /** Klickkörper der Hotspots, `userData.target` nennt die Ziel-ID */
  targets: readonly Object3D[];
};

export type Stage = {
  scene: Scene;
  /** Räume aus world3d, für Rechnungen über Türen (doors.ts) */
  readonly worlds: ReadonlyMap<string, Room3D>;
  rooms: ReadonlyMap<string, StageRoom>;
  room(id: string): StageRoom;
  /** Raum, in dem Klicks, Licht und Klang gerade gelten */
  readonly active: StageRoom;
  setActive(id: string): void;
  /** Welche Räume gezeichnet werden: einer oder zwei mit gemeinsamer Tür. `all` nur, um beim Laden alles zu übersetzen. */
  show(ids: readonly string[], options?: { all?: boolean }): void;
  /** Ersetzt die Lichter einer Gruppe und baut alle ihre Programme neu, also nur beim Laden. Raumlichter raumlokal, `shared` in Weltachsen. */
  setLights(group: LightGroup, lights: readonly Light[]): void;
  lights(group: LightGroup): readonly Light[];
  /**
   * Alle Lampen, je Gruppe in ihren Achsen. Steht neben der Szene, nicht darin: three zählt die Lampen der Szene in den
   * Schlüssel jedes Programms, jede neue baute alle sichtbaren Räume neu auf. Materialien kennen ihre Lampen selbst.
   */
  readonly lamps: Group;
  /** Für Objekte, die nach dem Aufbau dazukommen: hängt sie an die Lichter ihrer Gruppe. */
  prepare(root: Object3D, group: LightGroup): void;
  /** Oberflächen einer Gruppe, für Regler und für Material, das erst später ans Netz kommt (figureLook.ts). */
  library(group: LightGroup): Library;
  /** Platz einer Gruppe (seats.ts), für alles, was mit ihm stehen bleibt, wenn der Raum geht */
  seat(group: LightGroup): Seat;
  /** Türflügel, 0 zu bis 1 ganz offen. An immer offenen Türen vergeht der Lichtschleier. */
  setDoor(asset: string, open: number): void;
  /** Gleicht alle Raumteile mit dem Spielstand ab, `snap` ohne Übergang. `arrive`: Was läuft, steht sofort am Ziel. */
  sync(state: GameState, options?: { snap?: boolean; arrive?: boolean; room?: string }): void;
  update(dtSec: number, time: number): void;
  /** Stellt einen Raum so hin, wie der Spielstand ihn will, auch wenn ihn niemand sieht. `update` lässt solche Räume liegen. */
  pose(room: string): void;
};

export type StageOptions = {
  scene: Scene;
  content: ContentIndex;
  worlds: ReadonlyMap<string, Room3D>;
  /** Fertig geladene GLB (assets.ts: `loadBuilt`) */
  assets: ReadonlyMap<string, LoadedAsset>;
  /** Stoffe für Verwandlungen (effects.ts) */
  looks?: ReadonlyMap<string, ChangeLook>;
  /** Hat der Raum eine Lichtdatei? Danach richtet sich die Art seines Platzes (seats.ts). */
  bakedRoom?: (room: string) => boolean;
  onHit(hit: PhaseHit): void;
};
