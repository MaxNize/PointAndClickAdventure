// Was ein Lösungsweg nicht nachspielt (FA-DEV-11, Kopf von recorder.ts): Befehle ohne Schritt, Befehle während des
// Laufens und Ziele, die der Abspieler nicht mehr fände. Die Texte stehen in `Recording.untracked`.
import { findTarget } from "../interaction/targets.ts";
import type { Runtime } from "../runtime/runtime.ts";
import type { WalkthroughStep } from "./steps.ts";

/** Befehlstypen ohne Schritt, die den Spielzustand nicht ändern. Sie fehlen im Lösungsweg, ohne ihn zu verfälschen. */
const STATE_NEUTRAL: readonly string[] = ["save", "turnPage", "closeBook"];
/**
 * Befehle, die beim Laufen nichts an der Figur ändern: `inspect` sagt nur die Beschreibung, `read` öffnet nur ein Buch, `skip` gilt einem Skript von
 * unterwegs. `craft` steht vor dem laufenden Schritt, dessen Aktion den Gegenstand schon abfragen kann.
 */
const SAFE_WHILE_WALKING: readonly string[] = ["inspect", "read", "craft", "skip"];

/** `onTheWay`: Die Figur lief wegen eines aufgezeichneten Schritts, und der Befehl gab ihr keinen neuen Weg. */
export function untrackedCommand(type: string, hasStep: boolean, onTheWay: boolean): string[] {
  if (!hasStep) return STATE_NEUTRAL.includes(type) ? [] : [`Befehl „${type}“`];
  return onTheWay && !SAFE_WHILE_WALKING.includes(type) ? [`Befehl „${type}“ während des Laufens`] : [];
}

/**
 * Aufrufen, wenn die Figur am Ziel von `step` steht, vor dessen Aktion. `interact`, `exit` und `useItem` suchen ihr Ziel
 * schon beim Befehl. Ein `craft` von unterwegs steht im Lösungsweg davor: Blendet der neue Gegenstand das Ziel aus
 * (`visibleIf`), lehnt der Kern den Schritt beim Abspielen ab, im Spiel lief die Aktion.
 */
export function untrackedTarget({ content, state }: Pick<Runtime, "content" | "state">, step: WalkthroughStep | undefined): string[] {
  const target = step?.target;
  return typeof target !== "string" || findTarget(content, state, target) ? [] : [`Ziel „${target}“ verschwand während des Laufens`];
}
