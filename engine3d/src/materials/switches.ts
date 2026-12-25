// Schalter des Grafikmenüs, die alle Materialien betreffen (src/app/graphicsControl.ts setzt sie, Vorgaben: src/app/graphics.ts).
import { uniform } from "three/tsl";
import type { F } from "./surface.ts";

const bends = uniform(1);
/** 1: Glas bricht das Bild dahinter, 0: einfache Durchsicht. Nur ein Wert, kein neues Programm. */
export const refraction = bends as unknown as F & { value: number };

const shines = uniform(1);
/** 1: Polierte Böden glänzen (`floor` in world3d), 0: matt wie jeder andere. Nur ein Wert. */
export const polished = shines as unknown as F & { value: number };

/** Flimmert in diesem Bild irgendwo heiße Luft? Setzt features/effects. Auch ohne Glas braucht sie dann die Kopie (behind.ts). */
export const heat = { shown: false };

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
