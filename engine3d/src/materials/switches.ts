// Schalter des Grafikmenüs, die alle Materialien betreffen (src/app/graphicsControl.ts setzt sie, Vorgaben: src/app/graphics.ts).
import { uniform } from "three/tsl";
import type { F } from "./surface.ts";

const bends = uniform(1);
/** 1: Glas bricht das Bild dahinter, 0: einfache Durchsicht. Nur ein Wert, kein neues Programm. */
export const refraction = bends as unknown as F & { value: number };

/** Flimmert in diesem Bild irgendwo heiße Luft? Setzt features/effects. Auch ohne Glas braucht sie dann die Kopie (behind.ts). */
export const heat = { shown: false };
/** Ist in diesem Bild eine Figur im Schatten? Setzt features/figureShade. Auch sie liest die Kopie. */
export const shadow = { shown: false };

/** Dunkelt die Bildkette Fugen und Ecken ab? Licht, das als leuchtende Fläche auf einem Boden liegt, braucht das, sonst deckt es seine Zeichnung zu. */
export const occlusion = { on: true };

let shimmer = true;
const listeners = new Set<() => void>();
/** Samt mit eigenem Schimmer. Steht im Programm, damit er ausgeschaltet nichts kostet: Der Wechsel übersetzt Samt neu. */
export const sheenOn = (): boolean => shimmer;
export function setSheen(on: boolean): void {
  if (on === shimmer) return;
  shimmer = on;
  for (const listener of [...listeners]) listener();
}
export function onSheen(listener: () => void): () => void { listeners.add(listener); return () => void listeners.delete(listener); }
