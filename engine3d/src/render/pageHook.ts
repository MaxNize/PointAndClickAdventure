// Vertrag zwischen Seite und Werkzeugen (tools/shots, tools/bench). Jede 3D-Seite ruft `exposePage` einmal auf, sobald
// sie weiß, was sie zeigt. Die Werkzeuge warten auf `ready`, stellen Ansicht und Zeit ein und warten auf `settle`.
import type { RendererInfo } from "./renderer.ts";
import type { Measurement, MeasureOptions } from "./measure.ts";

export type PageHook = {
  /** Erfüllt, wenn alles geladen und übersetzt ist. Abgelehnt, wenn die Szene nicht zustande kommt. */
  ready: Promise<void>;
  info(): RendererInfo & { quality?: string; output: [number, number] };
  /** Namen der festen Ansichten, die erste ist die Vorgabe. */
  views: readonly string[];
  setView(name: string): void;
  /** Hält die Zeit der Szene an (Sekunden), damit zwei Bilder vergleichbar sind. */
  setTime?(seconds: number): void;
  /** Zeichnet so viele Bilder, bis zeitliche Effekte stehen. */
  settle(frames: number): Promise<void>;
  /** Spielt ab `from` Sekunden so viele Bilder mit 60 je Sekunde und bleibt auf dem letzten stehen, ohne nachzuglätten. Zeigt Schlieren. */
  play?(from: number, frames: number): Promise<void>;
  measure?(options: MeasureOptions): Promise<Measurement>;
};

declare global {
  interface Window { __k3d?: PageHook }
}

export function exposePage(hook: PageHook): void {
  window.__k3d = hook;
}
