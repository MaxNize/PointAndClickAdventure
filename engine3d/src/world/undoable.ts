// Aufbau eines Pakets in einem Raum, der sich selbst zurücknimmt: Wirft er mittendrin, ist danach alles wieder weg, was er bis
// dahin angemeldet hat. Sonst bliebe es für immer stehen, denn ein Paket ohne Ergebnis bekommt beim Gehen kein `dispose`.
import type { RoomPart } from "./context.ts";

/** `later` gleich nach (oder vor) jedem Schritt rufen, der etwas hinterlässt. Zurück geht es rückwärts, und trotz Fehler ganz. */
export function undoable(build: (later: (undo: () => void) => void) => Pick<RoomPart, "update">): RoomPart {
  const steps: (() => void)[] = [];
  const dispose = () => {
    const errors: unknown[] = [];
    for (const undo of steps.splice(0).reverse()) try { undo(); } catch (e) { errors.push(e); }
    if (errors.length) throw errors[0];
  };
  try { return { ...build((undo) => void steps.push(undo)), dispose }; } catch (e) {
    try { dispose(); } catch { /* der erste Fehler zählt */ }
    throw e;
  }
}
