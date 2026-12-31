// Was die Akteure der Szene (actors.ts) nach außen zeigen.
import type { BufferGeometry, Object3D, Vector3 } from "three/webgpu";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import type { Known } from "./acquaintance.ts";
import type { LoadedAsset } from "./assets.ts";
import type { Look } from "./figureLook.ts";
import type { ClipAt, FigureModel } from "./figures.ts";
import type { FigureShade } from "./figureShade.ts";
import type { FigureSnow } from "./figureSnow.ts";
import type { LagPose } from "./lagPose.ts";
import type { Acquaintance } from "./nightLook.ts"; import type { ShadowBody } from "./shadowBody.ts";

/** Lage in der Welt. `yaw`: Drehung um y, 0 blickt nach +Z. */
export type ActorPose = { position: Vector3; yaw: number; moving?: boolean; /** Sie geht rückwärts: `yaw` gilt auch unterwegs, bei jedem Tempo. */ backwards?: boolean };

export type ActorView = {
  /** wie im Kern: `player`, `figur-kolben`, `gegenstand-oelkanne` */
  key: string;
  root: Object3D;
  /** Neuer Ort laut Kern. Die Figur läuft und dreht weich hinterher, `snap` setzt sie sofort hin. `leads`: Eine Szene führt sie, bis zum nächsten Bild zählt der Kern nicht. */
  place(pose: ActorPose, options?: { snap?: boolean; leads?: boolean }): void;
  /** Hat eine Szene sie in diesem Bild geführt? */ readonly led?: boolean;
  setActivity(a: ActorActivity): void;
  /** Platz laut Kern, nur bei Figuren. In einem Raum, in dem er nicht ist, gilt ihre Platzierung. Dorthin geht zurück, wer in einer Szene geführt wurde. */
  home?(): ActorPose;
  /** Blickziel in der Welt. Der Kopf folgt bis 70°. Ohne Angabe schaut die Figur geradeaus. Beim Gehen ruht der Blick. */
  lookAt(v?: Vector3): void;
  /** Stelle eines Clips, für alles, was im Takt der Figur bleiben soll. `undefined`: Sie kennt ihn nicht, wie jeder Graukasten. */
  clipAt?(clip: string): ClipAt | undefined;
  /** Ihr Clip für „steht“ geht rückwärts (`extras.stride` negativ), etwa beim Wischen. Wer sie so führt, lässt sie in die Gegenrichtung blicken. */
  readonly backwards?: boolean;
  /** Schnee, der auf ihr liegt, nur wenn es im Spiel einen Raum dafür gibt. Stellt features/figureSnow. */
  readonly snow?: FigureSnow | undefined;
  readonly shade?: FigureShade | undefined;
};

/** Ein Akteur mit allem, was nur `createActors` selbst braucht */
export type Entry = ActorView & {
  readonly room: string | undefined;
  /** Höhe der Sprechblase und der Augen über dem Boden, im Sitzen tiefer */
  readonly bubble: number; readonly eyes: number;
  target?: Object3D;
  /** Der Kern hat sie schon weggenommen, sie löst sich noch auf (dissolveActor.ts): Platz, Sitz und Clip bleiben, wie sie sind, und man klickt sie nicht mehr an. */
  frozen?: boolean;
  /** War sie zuletzt zu sehen? Nur gesetzt, solange ihr Raum es nicht ist. */
  paused?: boolean | undefined;
  /** Wohin sie gerade sieht (`lookAt`), bei Gegenständen nichts */
  readonly look?: Vector3 | undefined;
  /** Angemeldete Formen (freeRoom.ts): Dieselbe Figur steht in mehreren Räumen und als Spielfigur, alle teilen sich ihre Netze. */
  readonly held: readonly BufferGeometry[];
  readonly known?: Known | undefined;
  /** Wirft den Schatten der ganzen Figur (shadowBody.ts) */ readonly cast?: ShadowBody | undefined;
  /** Haltung im spiegelnden Boden, wenn sie eine eigene hat */
  readonly lag?: LagPose | undefined;
  /** Zusatzdrehung des Körpers zum Ziel einer Aktion, höchstens 50°. Mit `whole` ganz hin, bis zur nächsten Lage aus dem Kern (FA-E-89). */
  turnTo(v?: Vector3, whole?: boolean): void;
  reach?(v: Vector3): void;
  /** Zieht um, wenn nach dem Spielstand ein anderer ihrer Plätze gilt (seat.ts). Weich, wenn er nah liegt, außer mit `snap`. */
  reseat?(snap: boolean): void;
  /** Clips dieses Raums nach dem Spielstand neu wählen */
  dress?(): void;
  /** Stufe der Bekanntschaft nach dem Spielstand. Der Wandel läuft nur, wenn man die Figur sieht. */
  meet?(snap: boolean): void;
  /** Was die Figur sonst nach dem Spielstand zeigt, z. B. das Aufleuchten ihres Tranks */
  sync?(snap: boolean): void;
  update(dt: number): void;
};

export type Actors = {
  /**
   * Der Raum steht auf der Bühne: Seine Figuren und Gegenstände kommen dazu, an ihrem Platz und im Zustand des Spielstands. Vor den
   * Paketen aufrufen, das Licht nimmt sie dort auf. `assets` bleibt unverändert. Räume, die am Anfang stehen, sind schon da.
   */
  enter(room: string, assets: ReadonlyMap<string, LoadedAsset>): void;
  /** Wie `enter`, aber in Schritten, einer je Figur und Gegenstand */
  entering(room: string, assets: ReadonlyMap<string, LoadedAsset>): Generator<string, void>;
  /** Gibt sie wieder her, samt Puffern. Nach den Paketen und vor `stage.remove` (roomExit.ts). */
  leave(room: string): void;
  /** Ohne `room` im aktiven Raum. Lio gibt es nur einmal. */
  view(key: string, room?: string): ActorView | undefined;
  /** Punkt über dem Kopf, für die Sprechblase */
  headOf(key: string, room?: string): Vector3 | undefined;
  /** Farbe der Sprechblase einer Figur im aktiven Raum, solange sie von `textColor` abweicht (`souls`) */
  textColorOf(key: string): string | undefined;
  /** Eigene Haltungen im spiegelnden Boden, von allen Figuren, die man gerade sehen kann */
  lagging(): LagPose[];
  /** Klickkörper der sichtbaren Figuren und Gegenstände im aktiven Raum, ohne Lio */
  targets(): Object3D[];
  /** Sichtbarkeit nach dem Spielstand, in allen Räumen */
  refresh(): void;
  /** Stellt alle Figuren eines Raums an ihre Platzierung, Lio nur mit `player`. Mit `"walked"` läuft er sein letztes Stück selbst aus. */
  reset(room: string, options?: { player?: boolean | "walked" }): void;
  /** Lio wendet sich dem Ziel einer Aktion zu, mit `afar` ganz. Mit `afar` blickt niemand zu ihm hin, auch nicht bei seinem Satz (speakerGaze.ts). */
  faceTarget(target: string, afar?: boolean): void;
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

/** Ein Körper und wie gut man ihn kennt */
export type Body = { id: string; model: FigureModel; who: Acquaintance | undefined; known: Known | undefined; snow: FigureSnow | undefined; shade: FigureShade; held: readonly BufferGeometry[]; cast: ShadowBody | undefined };
