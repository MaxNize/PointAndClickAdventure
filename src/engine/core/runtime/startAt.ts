// Starts der Laufzeit an einer Stelle im Inhalt (FA-DEV-13, FA-DEV-14), im Entwicklungs-Build über URL-Parameter
// (dev/urlStart.ts): Zwischensequenz ab Schritt n, Dialog an einem Knoten. Beide reihen eine Aufgabe in den
// Effekt-Läufer (`runTask`), der Effekt-Vertrag bleibt unverändert. Jeder gelungene Start steht in `starts` und kommt
// als Ereignis `startedAt`, damit der Lösungsweg-Rekorder ihn als nicht nachspielbar markiert (FA-DEV-11), auch wenn
// er sich erst danach anhängt. Teil von `Runtime`, eigene Datei wegen der Zeilengrenze (NF-W-05).
import type { ContentIndex } from "../content/load.ts";
import { dialogAt, dialogStartError } from "../dialog/startDialog.ts";
import { cutsceneAt, cutsceneStartError } from "../effects/cutscene/cutscene.ts";
import { refuseAfterEnd } from "../effects/ending/ending.ts";
import type { EffectRunner } from "../effects/runner.ts";
import type { EffectTask } from "../effects/types.ts";
import type { CommandResult } from "./commands.ts";
import type { EngineEvents, EventBus, RuntimeError } from "./events.ts";
import type { GameState } from "./state.ts";

export type StartAt = {
  /**
   * Spielt die Zwischensequenz `cutscene` ab Schritt `step` ab (FA-DEV-14, im DEV über `?cutscene=<id>&step=<n>`): Die
   * Schritte davor spult der Kern vor wie `skip`. Läuft schon ein Skript, kommt sie danach dran. Fehler
   * (`content.ref-missing`, `cutscene.step-invalid`, `game.ended`) liefert und meldet er als `error`, dann startet nichts.
   */
  startCutsceneAt(cutscene: string, step: number): CommandResult;
  /**
   * Startet den Dialog `dialog` am Knoten `node`, ohne `node` am Startknoten (FA-DEV-13, im DEV über
   * `?dialog=<id>&node=<knoten>`). Sonst wie `startCutsceneAt`, Fehler: `content.ref-missing`, `game.ended`.
   */
  startDialogAt(dialog: string, node?: string): CommandResult;
  /** Gelungene Starts seit dem Anlegen, z. B. „Zwischensequenz „intro“ ab Schritt 2“. Nur lesen. */
  readonly starts: readonly string[];
};

/** Was die Starts von der Laufzeit brauchen. `content` als Funktion, weil `replaceContent` ihn ersetzt (FA-DEV-08). */
export type StartAtContext = {
  content(): ContentIndex;
  state: GameState;
  effects: EffectRunner;
  events: EventBus<EngineEvents>;
  /** Abgleich der Akteurszustände (`actorActivityChanged`), wie nach jedem Befehl. */
  sync(): void;
};

export function createStartAt({ content, state, effects, events, sync }: StartAtContext): StartAt {
  const starts: string[] = [];
  // Reiht eine Aufgabe ein oder liefert und meldet den Fehler: `game.ended` nach dem Spielende (FA-E-22), sonst den, den
  // die Prüfung vorab findet.
  const queueTask = (found: RuntimeError | undefined, task: EffectTask, start: string): CommandResult => {
    const refused = refuseAfterEnd(state);
    const error = refused && !refused.ok ? refused.error : found;
    if (error) events.emit("error", error);
    else {
      starts.push(start);
      events.emit("startedAt", { start });
      effects.runTask(task);
    }
    sync();
    return error ? { ok: false, error } : { ok: true };
  };
  return {
    startCutsceneAt: (cutscene, step) =>
      queueTask(cutsceneStartError(content(), cutscene, step), cutsceneAt(cutscene, step), `Zwischensequenz „${cutscene}“ ab Schritt ${step}`),
    startDialogAt: (dialog, node) =>
      queueTask(dialogStartError(content(), dialog, node), dialogAt(dialog, node), `Dialog „${dialog}“${node === undefined ? "" : ` am Knoten „${node}“`}`),
    starts,
  };
}
