// Spielende (FA-E-22, Asset-Vertrag: Aktionen `endGame`). Der Effekt `endGame` beendet das Spiel im Kern: Die Figur
// bleibt stehen, `gameEnded` geht einmal raus. Danach verwirft der Effekt-Läufer alle übrigen und neuen Effekte,
// `dispatch` lehnt jeden Befehl mit `game.ended` ab und `tick` ändert nichts mehr.
import type { CommandResult } from "../../runtime/commands.ts";
import type { GameState } from "../../runtime/state.ts";
import type { EffectHandler } from "../types.ts";

/** Handler für `endGame`. Ein zweites `endGame` (nur über verschachtelte Zuhörer denkbar) ändert nichts mehr. */
export const endGame: EffectHandler<"endGame"> = ({ state, events }) => {
  if (state.ended) return;
  state.ended = true;
  // Alles steht: kein Weg, kein Sprechtext, keine Animation aus `playAnimation`, keine Sequenz (FA-E-20), damit unter
  // dem Endbildschirm nichts weiterläuft.
  state.player.path = [];
  for (const figure of state.figures.values()) figure.path = [];
  state.speaking.clear();
  state.animating.clear();
  state.cutscenes.length = 0;
  events.emit("gameEnded", {});
};

/** Antwort von `dispatch` nach dem Spielende, unabhängig vom Befehl. Der Zustand bleibt unverändert. */
export function refuseAfterEnd(state: Pick<GameState, "ended">): CommandResult | undefined {
  if (!state.ended) return undefined;
  return { ok: false, error: { code: "game.ended", message: "Das Spiel ist beendet, Befehle werden nicht mehr angenommen" } };
}
