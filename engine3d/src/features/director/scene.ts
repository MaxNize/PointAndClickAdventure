// Gerüst einer Szene der Regie (Theaterstück, Finale): Sie beginnt mit ihrer Zwischensequenz, arbeitet ihre Einstellungen der
// Reihe nach ab und gibt die Kamera am Ende zurück. Wird die Sequenz übersprungen, schneidet sie sofort auf die Folgekamera.
import type { RoomPart, WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import type { Claim, Desk, Shot } from "./desk.ts";

/** Kommt dran, wenn die vorige Einstellung lief, seit ihr `after` Sekunden vergangen sind und `when` gilt. */
export type Beat = { when?(): boolean; after?: number; go(claim: Claim): void };
export type SceneCamera = {
  /** Zwischensequenz, deren Bild diese Szene führt. Wird sie übersprungen, steht der Raum sofort am Ziel (catchUp.ts). */
  cutscene?: string;
  /**
   * Wie `Feature.room`: Der Raum steht, `dispose` des Ergebnisses kommt, bevor er geht. Alles an seinen Netzen und Knoten entsteht
   * hier und nicht beim Start. Die Szenen kommen in ihrer Reihenfolge dran, ihre Figuren stehen schon. Fehlt es, hält die Szene
   * keinen Raum fest, sondern fragt je Bild `stage.active`. Spielt sie nur in einem Raum: `inRoom`. Rechnet sie lange, baut sie in
   * Schritten (Generator), dazwischen laufen Bilder. In die Bühne kommt dann alles erst mit dem letzten: Vorher kann jemand abbrechen.
   */
  room?(room: StageRoom): RoomPart | Generator<string, RoomPart> | undefined;
  update(dt: number): void;
  /** Eine Türfahrt hat das Pult geräumt. */
  reset(): void;
  dispose(): void;
};

/** Szene, die nur in einem Raum spielt: Sie entsteht mit ihm, geht mit ihm und entsteht neu, wenn er wiederkommt. */
export function inRoom(id: string, build: (room: StageRoom) => SceneCamera | Generator<string, SceneCamera> | undefined): SceneCamera {
  let scene: SceneCamera | undefined;
  const dispose = () => { const last = scene; scene = undefined; last?.dispose(); };
  const inSteps = function* (steps: Generator<string, SceneCamera>): Generator<string, RoomPart> { scene = yield* steps; return { dispose }; };
  return {
    room(room) {
      if (room.id !== id) return undefined;
      const made = build(room);
      if (made && "next" in made) return inSteps(made);
      scene = made;
      return { dispose };
    },
    update(dt) { scene?.update(dt); },
    reset() { scene?.reset(); },
    dispose,
  };
}

/** Was eine Szene vom Kontext braucht, damit Tests sie ohne Browser spielen können */
export type SceneContext = Pick<WorldContext, "host" | "stage" | "actor">;

export function createScene({ host }: SceneContext, desk: Desk, { cutscene, beats, back = 2, stay }: {
  cutscene: string; beats: readonly Beat[];
  /** Dauer der Rückfahrt zur Folgekamera in s */
  back?: number;
  /** Bild, auf dem die Kamera bleibt, wenn mit der Szene auch das Spiel zu Ende ist. Übersprungen schneidet sie dorthin. */
  stay?: () => Shot;
}): SceneCamera {
  const { state, events } = host.runtime;
  let claim: Claim | undefined, next = 0, since = 0, skipped = false;
  const off = events.on("cutsceneEnded", (e) => { if (e.cutscene === cutscene) skipped = e.skipped; });
  return {
    cutscene,
    update(dt) {
      if (!state.cutscenes.includes(cutscene)) {
        // Der letzte Befehl beendet das Spiel. Danach steht dieses Bild hinter dem Endbildschirm. Fehlen noch Einstellungen, wurde übersprungen.
        if (stay && state.ended) {
          if (next < beats.length) claim?.cut(stay());
          next = beats.length;
          return;
        }
        claim?.release(skipped ? 0 : back);
        claim = undefined;
        return;
      }
      if (!claim) { claim = desk.claim(cutscene, 20); next = 0; since = 0; skipped = false; }
      since += dt;
      const beat = beats[next];
      if (!beat || since < (beat.after ?? 0) || (beat.when && !beat.when())) return;
      beat.go(claim);
      next++;
      since = 0;
    },
    reset() { claim = undefined; },
    dispose: off,
  };
}
