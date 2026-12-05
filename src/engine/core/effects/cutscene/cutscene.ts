// Zwischensequenz (FA-E-20, Asset-Vertrag: Aktionen, Abschnitt Zwischensequenz). Der Effekt `startCutscene` spielt die
// `steps` der Sequenz in einem eigenen Läufer ab und hält die aufrufende Liste bis zum Ende an. Solange sie läuft, ist
// die Laufzeit busy: Befehle außer `skip` lehnt der Kern ab. `skip` spult den Rest vor: Jeder Effekt stellt sofort sein
// Endergebnis her (Figuren am Ziel, Flags und Inventar gesetzt, Texte entfallen), sofortige laufen normal.
// FA-DEV-14 (ab Schritt n) dockt an `playCutscene` an: Schritte 0 bis n−1 laufen lassen und vorspulen, dann der Rest.
import type { GameState } from "../../runtime/state.ts";
import type { Effect } from "../../schema/index.ts";
import type { Blocker, EffectContext, EffectHandler, SpawnRunner } from "../types.ts";

/** true, solange eine Zwischensequenz läuft. */
export const inCutscene = (state: Pick<GameState, "cutscenes">): boolean => state.cutscenes.length > 0;

/** Ein Klick schickt `skip` statt seiner Wirkung: während eines Sprechtexts (FA-E-18) oder einer Zwischensequenz. */
export const clickSkips = (state: Pick<GameState, "cutscenes" | "speech">): boolean => state.speech !== undefined || inCutscene(state);

/**
 * Startet die Sequenz `id` mit `steps` in einem eigenen Läufer und meldet `cutsceneStarted`. Der Blocker gibt dem
 * Läufer die Zeit jedes Ticks und meldet am Ende `cutsceneEnded`, mit `skipped`, wenn vorgespult wurde.
 */
export function playCutscene(ctx: EffectContext, id: string, steps: readonly Effect[], spawn: SpawnRunner): Blocker {
  const { state, events } = ctx;
  const inner = spawn();
  let skipped = false;
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    const at = state.cutscenes.lastIndexOf(id);
    if (at >= 0) state.cutscenes.splice(at, 1); // nach `endGame` schon leer
    events.emit("cutsceneEnded", { cutscene: id, skipped });
  };
  const fastForward = () => {
    skipped = true;
    inner.fastForward();
  };
  // Zeit für den inneren Läufer. Mit 0 (z. B. nach `choose` eines Dialogs in der Sequenz, FA-E-19) trotzdem
  // weiterschalten, `tick(0)` täte nichts.
  const step = (dtMs: number): number | undefined => {
    if (dtMs > 0) return inner.tick(dtMs);
    inner.run([]);
    return inner.busy ? undefined : 0;
  };
  state.cutscenes.push(id);
  events.emit("cutsceneStarted", { cutscene: id });
  inner.run(steps);
  return {
    advance(dtMs) {
      if (done) return dtMs;
      const rest = inner.busy ? step(dtMs) : dtMs;
      if (rest === undefined) return undefined;
      end();
      return rest;
    },
    skip: fastForward,
    finish: fastForward,
  };
}

/**
 * Handler für `startCutscene`. Fehler, die Liste läuft weiter: unbekannte Sequenz (`effect.cutscene-unknown`), Sequenz
 * läuft schon, direkt oder über andere Sequenzen (`effect.cutscene-recursive`, sonst endlose Verschachtelung).
 */
export const startCutscene: EffectHandler<"startCutscene"> = (ctx, { cutscene }, spawn) => {
  const def = ctx.content.cutscenes.get(cutscene);
  if (!def) return { error: { code: "effect.cutscene-unknown", message: `Zwischensequenz „${cutscene}“ gibt es nicht` } };
  if (ctx.state.cutscenes.includes(cutscene))
    return { error: { code: "effect.cutscene-recursive", message: `Zwischensequenz „${cutscene}“ läuft schon und startet sich selbst` } };
  return { wait: playCutscene(ctx, cutscene, def.steps, spawn) };
};
