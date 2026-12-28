// Wie der Titel den Raum des Ladebildschirms verlässt. Reine Rechnung, damit der Test sie ohne Browser prüft.
import type { TitlePhase } from "../../ui/title/gate.ts";
import { LEAVE, LEAVE_CHAPTER, type Stage } from "../loading/pace.ts";

export type Way = {
  times: typeof LEAVE | typeof LEAVE_CHAPTER;
  /** Ab hier zieht sich das Licht auf die Linie zurück */ leaves(phase: TitlePhase): boolean;
  /** Die Knöpfe sind zu sehen */ shown(stage: Stage): boolean;
  /** Es bewegt sich nichts, was ein stehendes Bild stören würde, siehe `data-open` in loading.css */ still(phase: TitlePhase, stage: Stage): boolean;
};

export const WAYS: Readonly<Record<"start" | "chapter" | "resume", Way>> = {
  /** Start des Spiels: Das Licht geht von selbst, dahinter steht der Titel mit der Linie der Eröffnung. */
  start: { times: LEAVE, leaves: (phase) => phase === "ready" || phase === "opening", shown: (stage) => stage === "fading" || stage === "over", still: (_, stage) => stage === "over" },
  /** Kapitel: Der Raum bleibt hell, bis man beginnt, dann geht das Licht. */
  chapter: { times: LEAVE_CHAPTER, leaves: (phase) => phase === "opening", shown: () => true, still: (phase) => phase === "ready" },
  /** Fortsetzen: Es folgt keine Eröffnung, also führt auch nichts auf ihre Linie. Der Raum bleibt hell, und der ganze Titel blendet ins Spiel aus. */
  resume: { times: LEAVE_CHAPTER, leaves: () => false, shown: () => true, still: (phase) => phase === "ready" },
};

export const wayOf = (chapter: boolean, resumes: boolean): Way => (resumes ? WAYS.resume : chapter ? WAYS.chapter : WAYS.start);
