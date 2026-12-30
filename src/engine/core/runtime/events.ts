// Typisierter Event-Bus des Kerns (FA-E-07, Engine-Konzept: Befehle und Ereignisse). Der Kern meldet Änderungen,
// die Darstellung hört zu. Jedes Ereignis hat einen Typ in `EngineEvents`. Neue Ereignisse kommen dort dazu.
import type { DialogChoice } from "../dialog/session.ts";
import type { Facing } from "../schema/index.ts";
import type { SpeechLine } from "../speech/speech.ts";
import type { TimingJudged } from "../timing/types.ts";
import type { ActorActivity } from "./activity.ts";

/** Fehler zur Laufzeit mit stabilem Code `<bereich>.<grund>` (Asset-Vertrag: Fehlercodes). */
export type RuntimeError = { code: string; message: string };

export type EngineEvents = {
  /** Ein Akteur hat sich bewegt. `actor` ist der Schlüssel wie in `data-actor`, die Spielfigur heißt `player`. */
  actorMoved: { actor: string; x: number; y: number; facing: Facing; moving: boolean };
  /** Der Zustand eines Akteurs hat gewechselt, z. B. von `idle` zu `walk` (FA-E-12). Jeder Akteur beginnt mit `idle`. */
  actorActivityChanged: { actor: string; activity: ActorActivity };
  /** Ein Raum ist aktiv geworden. */
  roomEntered: { room: string };
  /** Ein Flag wurde gesetzt (`on`) oder gelöscht, nur bei echtem Wechsel (FA-E-17). */
  flagChanged: { flag: string; on: boolean };
  /** Die Anzahl eines Gegenstands im Inventar hat sich geändert, `count` ist die neue Anzahl (FA-E-17). */
  inventoryChanged: { item: string; count: number };
  /** Ein Rezept ist fertig hergestellt, `item` liegt im Inventar (FA-G-01). Darauf hört die Anzeige, nicht auf `ok` von `craft`. */
  crafted: { recipe: string; item: string };
  /** Ein Befehl oder Effekt ist gescheitert. */
  error: RuntimeError;
  /** Ein Raumteil mit `visibleIf` im aktuellen Raum ist erschienen oder verschwunden (FA-E-23). */
  partVisibilityChanged: { part: string; visible: boolean };
  /** Ein Sprechtext beginnt (FA-E-18). Die Darstellung zeigt ihn über `actor`, bis `sayEnded` für ihn kommt. */
  say: SpeechLine;
  /** Der Sprechtext von `actor` ist vorbei: abgelaufen oder übersprungen (FA-E-18). */
  sayEnded: { actor: string };
  /** Der Effekt `endGame` hat das Spiel beendet, genau einmal je Laufzeit (FA-E-22). */
  gameEnded: Record<string, never>;
  /** Ein Dialog hat am Knoten `node` begonnen (FA-E-19). */
  dialogOpened: { dialog: string; node: string };
  /** Der Dialog bietet `options` zur Wahl an (`choose`). Eine leere Liste nimmt das Angebot zurück, z. B. nach der Wahl. */
  dialogOptions: { dialog: string; node: string; options: readonly DialogChoice[] };
  /** Der Dialog ist zu: `end`, Knoten ohne angebotene Option, Raumwechsel oder Spielende (FA-E-19). */
  dialogClosed: { dialog: string };
  /** Eine Zwischensequenz beginnt (FA-E-20). Bis `cutsceneEnded` schickt ein Klick `skip`. */
  cutsceneStarted: { cutscene: string };
  /** Eine Zwischensequenz ist vorbei, abgelaufen oder mit `skip` vorgespult (`skipped`, FA-E-20). */
  cutsceneEnded: { cutscene: string; skipped: boolean };
  /** Die vorgemerkte Handlung am Ziel des Wegs fällt aus, weil unterwegs eine Sanduhr abgelaufen ist (FA-E-65). Ersetzt sie ein Befehl, kommt nichts. */
  approachDropped: Record<string, never>;
  /** Ein lesbares Buch ist aufgeschlagen (FA-E-78). `page`: Stelle in `pages`, ab 0. */
  bookOpened: { book: string; page: number };
  /** Im offenen Buch liegt eine andere Seite auf. */
  pageTurned: { book: string; page: number };
  /** Das Buch ist zu, durch `closeBook` oder den Kern selbst (Vorspulen, Lösungsweg). */
  bookClosed: { book: string };
  /** Ein Brett ist offen (FA-E-68). Was darauf liegt, melden `flagChanged` und der Spielstand. */
  boardOpened: { board: string };
  /** Ein Platz nimmt das Stück nicht, es sagt seinen Satz und bleibt, wo es war (FA-E-74). */
  pieceRefused: { board: string; piece: string; place: string; text: string };
  /** Das Brett ist zu: weggelegt, gelöst, gescheitert, zurückgesetzt oder durch eine abgelaufene Sanduhr. */
  boardClosed: { board: string };
  /** Ein Epilog zeigt ein Bild (FA-E-79), das erste beim Start. `step`: Stelle in `steps`, ab 0. Schritte können ausfallen (FA-E-90), auch der erste. */
  epilogStep: { epilog: string; step: number };
  /** Der Epilog ist vorbei: nach dem letzten Bild oder übersprungen. Danach laufen seine Folgen. */
  epilogEnded: { epilog: string };
  /** Ein Zeitspiel ist offen (FA-E-63, FA-E-64). Den laufenden Stand liest die Darstellung aus `state.timing`. */
  timingOpened: { timing: string };
  /** Das Zeitspiel ist zu: geschafft, ohne Zeitdruck weiter, abgelaufene Sanduhr oder Spielende. Danach laufen seine Folgen. */
  timingClosed: { timing: string };
  /** Eine Wertung im offenen Zeitspiel. Klicks, die nicht zählen, meldet er nicht. */
  timingJudged: TimingJudged;
  /** Ein Start an einer Stelle im Inhalt ist eingereiht: Sequenz ab Schritt n (FA-DEV-14), Dialog am Knoten (FA-DEV-13). */
  startedAt: { start: string };
};

export type Listener<T> = (payload: T) => void;

export type EventBus<E> = {
  /** Meldet einen Zuhörer an. Die Rückgabe meldet ihn wieder ab. */
  on<K extends keyof E>(type: K, listener: Listener<E[K]>): () => void;
  emit<K extends keyof E>(type: K, payload: E[K]): void;
};

export function createEventBus<E>(): EventBus<E> {
  const listeners = new Map<keyof E, Set<Listener<never>>>();
  return {
    on(type, listener) {
      const set = listeners.get(type) ?? new Set();
      listeners.set(type, set);
      set.add(listener as Listener<never>);
      return () => void set.delete(listener as Listener<never>);
    },
    emit(type, payload) {
      // Kopie, damit Zuhörer sich während der Meldung ab- oder anmelden dürfen.
      for (const listener of [...(listeners.get(type) ?? [])]) (listener as Listener<typeof payload>)(payload);
    },
  };
}
