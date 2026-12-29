// Bildschleife des Spiels: wartet auf den Schirm, lässt nach der Grenze Bilder aus und hält für immer an, sobald `stopped` gilt.
import { watchHiddenTab, type Page } from "@engine/adapters/hiddenTab.ts";
import { createFrameGate, type FrameLimit } from "./frameGate.ts";

export type FrameLoop = {
  limit(): FrameLimit;
  stopped(): boolean;
  /** Ein Bild. `ms`: Zeit seit dem letzten, nach einem verdeckten Tab gekürzt (FA-E-65) */
  draw(ms: number): void;
  /** Die Seite, Vorgabe `document` */
  page?: Page;
};

export function runFrames({ limit, stopped, draw, page = document }: FrameLoop): void {
  const gate = createFrameGate(performance.now()), tab = watchHiddenTab(page);
  const loop = (now: number) => {
    if (stopped()) { tab.stop(); return; }
    const ms = gate.tick(now, limit());
    if (ms !== undefined) draw(tab.limit(ms));
    // Jedes Mal frisch gelesen: Messungen halten die Schleife an, indem sie die Funktion ersetzen (pageHandle.ts).
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
