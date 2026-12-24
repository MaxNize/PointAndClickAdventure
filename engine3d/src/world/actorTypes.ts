// Was die Akteure der Szene (actors.ts) nach außen zeigen.
import type { Object3D, Vector3 } from "three/webgpu";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import type { Look } from "./figureLook.ts";

/** Lage in der Welt. `yaw`: Drehung um y, 0 blickt nach +Z. */
export type ActorPose = { position: Vector3; yaw: number; moving?: boolean };

export type ActorView = {
  /** wie im Kern: `player`, `figur-kolben`, `gegenstand-oelkanne` */
  key: string;
  root: Object3D;
  /** Neuer Ort laut Kern. Die Figur läuft und dreht weich hinterher, `snap` setzt sie sofort hin. */
  place(pose: ActorPose, options?: { snap?: boolean }): void;
  setActivity(a: ActorActivity): void;
  /** Blickziel in der Welt. Der Kopf folgt bis 70°. Ohne Angabe schaut die Figur geradeaus. Beim Gehen ruht der Blick. */
  lookAt(v?: Vector3): void;
};

/** Ein Akteur mit allem, was nur `createActors` selbst braucht */
export type Entry = ActorView & {
  readonly room: string | undefined;
  /** Höhe der Sprechblase und der Augen über dem Boden */
  bubble: number; eyes: number;
  target?: Object3D;
  /** Zusatzdrehung des Körpers zum Ziel einer Aktion, höchstens 50° */
  turnTo(v?: Vector3): void;
  reach?(v: Vector3): void;
  /** Clips dieses Raums nach dem Spielstand neu wählen */
  dress?(): void;
  /** Stufe der Bekanntschaft nach dem Spielstand. Der Wandel läuft nur, wenn man die Figur sieht. */
  meet?(snap: boolean): void;
  /** Was die Figur sonst nach dem Spielstand zeigt, z. B. das Aufleuchten ihres Tranks */
  sync?(snap: boolean): void;
  update(dt: number): void;
};

export type Actors = {
  /** Ohne `room` im aktiven Raum. Lio gibt es nur einmal. */
  view(key: string, room?: string): ActorView | undefined;
  /** Punkt über dem Kopf, für die Sprechblase */
  headOf(key: string, room?: string): Vector3 | undefined;
  /** Dasselbe für alle anderen Figuren, die im aktiven Raum zu sehen sind */
  headsBeside(key: string): Vector3[];
  /** Klickkörper der sichtbaren Figuren und Gegenstände im aktiven Raum, ohne Lio */
  targets(): Object3D[];
  /** Sichtbarkeit nach dem Spielstand, in allen Räumen */
  refresh(): void;
  /** Stellt alle Figuren eines Raums an ihre Platzierung, Lio nur mit `player`. Mit `"walked"` läuft er sein letztes Stück selbst aus. */
  reset(room: string, options?: { player?: boolean | "walked" }): void;
  /** Lio wendet sich dem Ziel einer Aktion zu. */
  faceTarget(target: string): void;
  /**
   * Tauscht den Körper der Spielfigur, vor dem Kapitel (Titel). `view("player")` und ihr `root` bleiben dieselben, Regie, Klang
   * und Türfahrt halten sie fest. Alle Körper aus `players` gibt es von Anfang an, sonst stockte der Wechsel.
   */
  setPlayer(id: string): void;
  /** Das Kapitel beginnt: Die nicht gewählten Körper verlassen die Szene. Danach lässt sich die Spielfigur nicht mehr wechseln. */
  keepPlayer(): void;
  /** Dunkel mit Stufen der Bekanntschaft oder farbig (nur Vita, die anderen als Scherenschnitt). Wirkt sofort. */
  setLook(look: Look): void;
  /** Hält alle außer der Spielfigur auf einer Stufe, `undefined` gibt sie wieder dem Spielstand. Für Bilder. */
  fixStage(stage: number | undefined): void;
  update(dtSec: number): void;
  dispose(): void;
};
