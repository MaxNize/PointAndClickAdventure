// Was die Reihenfolge der Räume im laufenden Spiel neu zählt.
import assert from "node:assert/strict";
import test from "node:test";
import { followDoors } from "./rooms.ts";

test("FA-E-31: Ein Flag oder ein Gegenstand kann eine Tür öffnen, neu gezählt wird höchstens einmal je Bild", () => {
  const heard = new Map<string, () => void>();
  let counted = 0;
  const frame = followDoors({ on: (name: string, run: () => void) => { heard.set(name, run); return () => {}; } } as never, () => { counted++; });
  const after = (...names: string[]) => { counted = 0; for (const name of names) heard.get(name)?.(); frame(); return counted; };
  assert.deepEqual([after(), after("flagChanged", "flagChanged", "inventoryChanged"), after(), after("inventoryChanged"), after("flagChanged")], [0, 1, 0, 1, 1]);
});
