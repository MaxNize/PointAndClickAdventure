// Was die Bühne (stage.ts) nach außen zeigt: ein Raum, die ganze Bühne und was sie zum Aufbau braucht.
import type { Group, Light, Object3D, Scene } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Room } from "@engine/core/schema/index.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { Library } from "../materials/library.ts";
import type { LoadedAsset } from "./assets.ts";
import type { Changes } from "./changes.ts";
import type { DissolveStuff } from "./dissolveSchema.ts";
import type { Dissolves } from "./dissolves.ts";
import type { PhaseHit, RoomDrives } from "./drives.ts";
import type { ChangeLook } from "./effects.ts";
import type { RoomFrame } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import type { SceneFlags } from "./sceneFlags.ts";
import type { Seat, Seats } from "./seats.ts";
import type { StandardView } from "./standardView.ts";
import type { Walkers } from "./walkers.ts";

/** Lichtgruppe: Raum-ID oder `shared` für alles, was in mehreren Räumen zu sehen ist (Figuren, Türen). */
export type LightGroup = string;

/** Lage und Maße eines Raums. Es gibt sie immer, auch wenn er nicht steht. */
export type RoomPlan = {
  id: string;
  /** Raum aus content3d */
  def: Room;
  /** Raum aus world3d */
  world: Room3D;
  frame: RoomFrame;
  view: StandardView;
};

export type StageRoom = RoomPlan & {
  /** Alles im Raum, raumlokale Meter */
  group: Group;
  drives: RoomDrives;
  changes: Changes;
  /** Modelle, die sich auflösen (docs/vertrag/aufloesung.md) */
  dissolves: Dissolves;
  /** Was auf Beinen läuft (docs/vertrag/laufwerk.md) */
  walkers: Walkers;
  /** Knoten mit vollem Namen (`part:rad`) in irgendeinem Asset des Raums, auch in den gemeinsamen Türen */
  node(name: string): Object3D | undefined;
  asset(id: string): LoadedAsset | undefined;
  /** Gegenstände der Übergaben (`gives`) je Name, der Ursprung ist die Mitte der Standfläche. Wo sie sind, bestimmt allein die Regie. */
  given: ReadonlyMap<string, Object3D>;
  /** Modelle der Bretter (`boards`) je Name, noch nicht im Raum. Fehlt eines, ist es nicht gebaut oder lädt nicht. */
  boards: ReadonlyMap<string, Object3D>;
  /** Zeitspiele, deren Aussehen im Raum steht. Schreibt nur features/timing. Fehlt eines, kommt die schlichte Ansicht. */
  ownTimings: Set<string>;
  /** Klickkörper der Hotspots, `userData.target` nennt die Ziel-ID */
  targets: readonly Object3D[];
};

export type Stage = {
  scene: Scene;
  /** Räume aus world3d, für Rechnungen über Türen (doors.ts) */
  readonly worlds: ReadonlyMap<string, Room3D>;
  /** Nur Räume, die gerade stehen */
  readonly rooms: ReadonlyMap<string, StageRoom>;
  /** Wirft, wenn der Raum nicht steht. Wer nur Lage und Maße braucht, fragt `plan`. */
  room(id: string): StageRoom;
  plan(id: string): RoomPlan;
  /** Setzt einen Raum auf einen Platz seiner Art, unsichtbar. Er braucht frisch geladene oder kopierte Assets: Der Aufbau ändert sie, auch wenn er scheitert. Dann wirft es, und alles ist wieder frei. */
  add(id: string, assets: ReadonlyMap<string, LoadedAsset>): StageRoom;
  /** Wie `add`, aber in Schritten, einer je Asset. Bis zum letzten steht der Raum nicht in `rooms`. `return()` räumt auf, was schon steht. */
  adding(id: string, assets: ReadonlyMap<string, LoadedAsset>): Generator<string, StageRoom>;
  /** Gibt einen Raum samt Puffern frei, sein Platz bleibt mit allen Programmen. Pakete müssen ihn vorher losgelassen haben, und nur `leave` (roomExit.ts) hält vorher seine Programme fest. */
  remove(id: string): void;
  /** Wirft wie `remove`, wenn der Raum nicht steht, aktiv oder zu sehen ist, ändert aber nichts. */
  checkFree(id: string): void;
  /** Alle Plätze, etwa um einen Ersatzplatz anzulegen (`spare`) */
  readonly seats: Seats;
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
  /** Hat der Raum eine Lichtdatei? Das gilt auch, solange er nicht steht. */
  bakes(room: string): boolean;
  /** Erreichte Marken der laufenden Szene. `sync` und die Clips der Figuren lesen sie mit. Wer sie ändert, gleicht danach nichts selbst ab, das tut startGame.ts. */
  readonly marks: SceneFlags;
  /** Türflügel, 0 zu bis 1 ganz offen. An immer offenen Türen vergeht der Lichtschleier. */
  setDoor(asset: string, open: number): void;
  /** Gleicht alle Raumteile mit dem Spielstand ab, `snap` ohne Übergang. `arrive`: Was läuft, steht sofort am Ziel. */
  sync(state: GameState, options?: { snap?: boolean; arrive?: boolean; room?: string }): void;
  /** Nach dem Überspringen: In allen Räumen steht noch in diesem Bild am Ziel, was unterwegs ist. Schleifen laufen weiter. Nach `update` aufrufen. */
  catchUp(state: GameState): void;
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
  /** Räume, die von Anfang an stehen, Vorgabe alle */
  rooms?: readonly string[];
  /** Stoffe für Verwandlungen (effects.ts) */
  looks?: ReadonlyMap<string, ChangeLook>;
  /** Stoffe zum Auflösen (effects.ts) */
  stuffs?: ReadonlyMap<string, DissolveStuff>;
  /** Hat der Raum eine Lichtdatei? Danach richtet sich die Art seines Platzes (seats.ts). */
  bakedRoom?: (room: string) => boolean;
  onHit(hit: PhaseHit): void;
};
