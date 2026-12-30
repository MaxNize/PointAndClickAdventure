// Handler je Effekt-Typ (FA-E-17, Engine-Konzept: Modulschnitt „Registry statt switch“, Asset-Vertrag: Aktionen).
// Neuer Effekt: Handler hier eintragen. Sofortige Effekte geben nichts zurück, blockierende ein `{ wait: Blocker }`.
// Handler bekommen als drittes Argument `spawn` für eigene innere Läufer (Zwischensequenz, Dialog).
import { openBoard, resetBoard } from "../board/board.ts";
import { openBook } from "../books/book.ts";
import { startDialog } from "../dialog/startDialog.ts";
import { startEpilog } from "../epilogs/epilog.ts";
import { sayEffect } from "../speech/say.ts";
import { evalCondition } from "../state/conditions.ts";
import { startClock, stopClock } from "./clock/clock.ts";
import { advanceCounter, resetCounter } from "./counter/counter.ts";
import { startCutscene } from "./cutscene/cutscene.ts";
import { endGame } from "./ending/ending.ts";
import { faceEffect } from "./figures/face.ts";
import { playAnimationEffect } from "./figures/playAnimation.ts";
import { walkToEffect } from "./figures/walkTo.ts";
import { pickUp } from "./items/pickUp.ts";
import { changeRoom } from "./room/changeRoom.ts";
import { resetRound, startTask, stepRound } from "./round/round.ts";
import { clearScale, putOn, takeOff } from "./scale/scale.ts";
import { startTiming } from "../timing/startTiming.ts";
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
  // Figuren und Zwischensequenz (FA-E-20)
  walkTo: walkToEffect,
  face: faceEffect,
  playAnimation: playAnimationEffect,
  startCutscene,
  // Handlungszähler (FA-E-69)
  advance: advanceCounter,
  resetCounter,
  // Waage (FA-E-67)
  putOn,
  takeOff,
  clearScale,
  openBook, // FA-E-78, books/book.ts
  // Sanduhr (FA-E-65)
  startClock,
  stopClock,
  // Brett (FA-E-68), board/board.ts
  openBoard,
  resetBoard,
  // Schrittrunde (FA-E-71, FA-E-72)
  startTask,
  stepRound,
  resetRound,
  startEpilog, // FA-E-79, epilogs/epilog.ts
  startTiming, // FA-E-63, FA-E-64, timing/startTiming.ts
};
