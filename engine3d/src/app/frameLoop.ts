// Bildschleife des Spiels: wartet auf den Schirm, lässt nach der Grenze Bilder aus und hält für immer an, sobald `stopped` gilt.
import { createFrameGate, type FrameLimit } from "./frameGate.ts";

export type FrameLoop = {
  limit(): FrameLimit;
  stopped(): boolean;
  /** Ein Bild. `ms`: Zeit seit dem letzten */
  draw(ms: number): void;
};

export function runFrames({ limit, stopped, draw }: FrameLoop): void {
  const gate = createFrameGate(performance.now());
  const loop = (now: number) => {
    if (stopped()) return;
    const ms = gate.tick(now, limit());
    if (ms !== undefined) draw(ms);
    // Jedes Mal frisch gelesen: Messungen halten die Schleife an, indem sie die Funktion ersetzen (pageHandle.ts).
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
