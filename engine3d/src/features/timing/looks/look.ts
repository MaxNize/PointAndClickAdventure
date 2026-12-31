// Was ein Aussehen eines Zeitspiels bekommt und kann. Es kennt weder Raum noch Rätsel, nur Knoten und den Stand des Spiels.
import type { Object3D } from "three/webgpu";
import type { Library } from "../../../materials/library.ts";
import type { RoomDrives } from "../../../world/drives.ts";
import type { BrewView, StirAct, TimingView } from "../../../world/timingSchema.ts";
import type { OpenHeat, OpenTiming } from "../source.ts";

export type LookFrame = {
  /** Fehlt, sobald das Spiel zu ist */ open?: OpenTiming | undefined; spec?: TimingView | undefined;
  /** Beim Brauen: `open.heat`, einmal je Bild gelesen, denn jeder Zugriff rechnet neu */ heat?: OpenHeat | undefined;
  /** Es ist die letzte Runde */ last?: boolean | undefined;
  /** Beim so vielten Fehler kocht es über */ limit: number;
  /** Was die Figur gerade tut, ohne steht sie still */ act?: StirAct | undefined;
  /** Vergangene Spielzeit (s), 0 in jeder Pause. Eine andere Uhr gibt es hier nicht. */ playedSec: number;
  /** Die nahe Ansicht ist zu sehen */ near: boolean;
  /** „Bewegung verringern“ ist an */ still: boolean;
};
export type Look = {
  update(now: LookFrame): void;
  /** Getroffen. `bubble`: Ort der Blase, die dazu gehört, sie platzt erst in `early` Sekunden */
  hit(bubble: { x: number; z: number } | undefined, early: number): void;
  miss(spec: TimingView): void;
  /** Brauen: Eine Zutat fällt hinein und bleibt (`in`) oder kommt wieder heraus (`back`). */
  drop(item: string, kind: "in" | "back", spec: TimingView): void;
  /** Übergekocht. Es muss von hier an zu sehen sein: Ist die Liste `boiled` leer, kommt die Phase dazu nie. */
  boil(): void;
  dispose(): void;
};
export type LookRoom = { node(name: string): Object3D | undefined; library: Library; drives: Pick<RoomDrives, "thin" | "glow"> };
/** Baut nichts, wenn ein Knoten fehlt. Bis das erste Spiel beginnt, ist davon nichts zu sehen. `brew`: Eines der Spiele an diesen Knoten ist ein Brauen. */
export type CreateLook = (room: LookRoom, nodes: TimingView["nodes"], brew?: BrewView) => Generator<string, Look | undefined>;
