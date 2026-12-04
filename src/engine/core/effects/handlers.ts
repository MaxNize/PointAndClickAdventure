// Handler je Effekt-Typ (FA-E-17, Engine-Konzept: Modulschnitt „Registry statt switch“, Asset-Vertrag: Aktionen).
// Neuer Effekt: Handler hier eintragen. Sofortige Effekte geben nichts zurück, blockierende ein `{ wait: Blocker }`.
// Noch ohne Handler, folgen mit ihren Stories: walkTo, face, playAnimation,
// startCutscene (FA-E-20).
import { startDialog } from "../dialog/startDialog.ts";
import { sayEffect } from "../speech/say.ts";
import { evalCondition } from "../state/conditions.ts";
import { endGame } from "./ending/ending.ts";
import { pickUp } from "./items/pickUp.ts";
import { changeRoom } from "./room/changeRoom.ts";
import type { Blocker, EffectHandlers } from "./types.ts";

/** Wartet `ms` Millisekunden Spielzeit und gibt die übrige Zeit an den nächsten Effekt weiter. */
export function countdown(ms: number): Blocker {
  let remaining = ms;
  return {
    advance(dtMs) {
      remaining -= dtMs;
      return remaining > 0 ? undefined : -remaining;
    },
  };
}

export const HANDLERS: EffectHandlers = {
  // Die Bedingung gilt im Moment, in dem das `if` an der Reihe ist. Der Zweig läuft an seiner Stelle.
  if: ({ state }, e) => ({ next: evalCondition(e.cond, state) ? e.then : (e.else ?? []) }),
  setFlag: ({ world }, e) => world.setFlag(e.flag, true),
  clearFlag: ({ world }, e) => world.setFlag(e.flag, false),
  addItem: ({ world }, e) => world.addItem(e.item),
  removeItem: ({ world }, e) => world.removeItem(e.item),
  pickUp,
  wait: (_ctx, e) => ({ wait: countdown(e.ms) }),
  say: sayEffect,
  endGame,
  startDialog,
  changeRoom, // FA-E-16, room/changeRoom.ts
};
