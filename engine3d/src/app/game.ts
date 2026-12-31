// Was das laufende Spiel (startGame.ts) der Oberfläche, den Prüfungen und den Bildern zeigt.
import type { Vector3 } from "three/webgpu";
import type { TimingPace } from "@engine/render/Timing/pace.ts";
import type { PickAt } from "../input/pick.ts";
import type { FrameMeter } from "../render/frameMeter.ts";
import type { Highlight } from "../render/highlight.ts";
import type { RendererInfo } from "../render/renderer.ts";
import type { Actors } from "../world/actors.ts";
import type { Bag } from "../ui/items/bag.ts";
import type { FrameTime, WorldContext } from "../world/context.ts";
import type { Transit } from "../world/transit.ts";
import type { Rooms } from "./rooms.ts";
import type { Rebuild } from "./graphicsControl.ts";
import type { PlayerStore } from "./playerStore.ts";

export type Game = {
  ctx: WorldContext;
  info: RendererInfo;
  /** Zeit eines Klicks für das offene Zeitspiel (FA-E-63) */
  pace: TimingPace;
  output(): [number, number];
  /** Baut die Bildkette nach einer Änderung der Grafik gerade um? Für das Grafikmenü. */
  rebuild: Rebuild;
  /** Wen man spielt. Bis zum Kapitel wählbar, der Inhalt des Kerns wechselt mit. */
  player: PlayerStore;
  actors: Actors;
  transit: Transit;
  /** Welche Räume stehen und bereit sind. Nach dem Start fehlen noch alle bis auf den ersten. */
  warmup: Rooms;
  /** Erfüllt, wenn der Browser die Verläufe der Oberfläche übersetzt hat (ui/warmUp.ts), auch nach einem Fehler */
  surface: Promise<void>;
  /** Modelle und Bildchen der Gegenstände, fehlt ohne Oberfläche */
  bag: Bag | undefined;
  pickAt: PickAt;
  /** Saum um ein Ziel, gesteuert von src/ui/hover */
  highlight: Highlight;
  /** Weltpunkt → Punkt im Fenster, `undefined` hinter der Kamera */
  toScreen(world: Vector3): { x: number; y: number } | undefined;
  /** Ruft `listener` nach jedem Bild, wenn alle Lagen feststehen */
  onFrame(listener: (t: FrameTime) => void): () => void;
  /** Hängt die Messung des Performance-Overlays um jedes gezeichnete Bild. Gibt eine Funktion zum Abhängen zurück. */
  setMeter(meter: FrameMeter): () => void;
  /** Feste Ansicht für Bilder: gilt vor den Paketen, damit auch deren eigene Durchgänge sie sehen, und noch einmal danach. */
  setShot(look: (() => void) | undefined): void;
  /** Startet das Kapitel. Einmal aufrufen, wenn die Oberfläche hängt. */
  begin(): void;
  /** Hält Szene und Spiel an und stellt die Szenenzeit, `undefined` lässt sie weiterlaufen. Für Bilder. */
  freeze(time: number | undefined): void;
  /** Rechnet genau ein Bild mit fester Zeit, bei angehaltener Schleife. Für Bilder. */
  step(dtSec: number): void;
};
