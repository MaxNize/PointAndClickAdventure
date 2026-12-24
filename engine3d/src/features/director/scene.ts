// Gerüst einer Szene der Regie (Theaterstück, Finale): Sie beginnt mit ihrer Zwischensequenz, arbeitet ihre Einstellungen der
// Reihe nach ab und gibt die Kamera am Ende zurück. Wird die Sequenz übersprungen, schneidet sie sofort auf die Folgekamera.
import type { WorldContext } from "../../world/context.ts";
import type { Claim, Desk, Shot } from "./desk.ts";

/** Kommt dran, wenn die vorige Einstellung lief, seit ihr `after` Sekunden vergangen sind und `when` gilt. */
export type Beat = { when?(): boolean; after?: number; go(claim: Claim): void };
export type SceneCamera = {
  update(dt: number): void;
  /** Eine Türfahrt hat das Pult geräumt. */
  reset(): void;
  dispose(): void;
};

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
