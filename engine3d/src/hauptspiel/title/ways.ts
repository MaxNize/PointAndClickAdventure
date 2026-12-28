// Vom Ladebildschirm ins Menü und von dort ins Spiel. Reine Rechnung, damit der Test sie ohne Browser prüft.
import type { TitlePhase } from "../../ui/title/gate.ts";
import type { Stage } from "../loading/pace.ts";

/** Was der Titel gerade weiß. `resumes`: Es gibt einen Stand, mit dem es weitergeht. `away`: Die Seite lädt gleich neu */
export type Scene = { phase: TitlePhase; stage: Stage; resumes: boolean; away: boolean };
export type Look = {
  /** Der Raum des Ladebildschirms */ room: Stage;
  /** Hinter dem Namen steht das Licht des Horizonts */ lit: boolean;
  /** Die Menüpunkte sind zu sehen */ shown: boolean;
};

/** Sobald alles geladen ist, zieht sich das Licht des Raums auf die Linie zurück, und aus ihr geht der Horizont auf. */
export const leaves = (phase: TitlePhase): boolean => phase === "ready" || phase === "opening";
const horizon = (stage: Stage): boolean => stage === "fading" || stage === "over";

/** Die Seite lädt gleich neu: Alles Licht geht aus. */
const leaving = (stage: Stage): Look => ({ room: stage === "room" ? "closing" : stage, lit: false, shown: false });
/** Vor `ready` steht nur der Raum, nach einer Störung bleibt der Weg zu einem neuen Spiel. */
const still = (phase: TitlePhase, room: Stage): Look => ({ room, lit: false, shown: phase === "failed" });

export function lookOf({ phase, stage, resumes, away }: Scene): Look {
  if (away) return leaving(stage);
  if (!leaves(phase)) return still(phase, stage);
  // Wer weiterspielen will, wartet auf keinen Übergang, und danach blendet das ganze Bild ins Spiel aus, denn es folgt keine Eröffnung.
  if (resumes) return { room: stage, lit: horizon(stage), shown: true };
  // Ein neues Spiel beginnt mit der Linie allein. Auch der Raum geht dann sofort, statt noch hell zu stehen. Wählen lassen sich die Punkte ab `ready`.
  if (phase === "opening") return leaving(stage);
  return { room: stage, lit: horizon(stage), shown: horizon(stage) };
}
