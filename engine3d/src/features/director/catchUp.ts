// Nach einer übersprungenen Sequenz steht der Raum im nächsten Bild am Ziel (FA-E-41). Hatte sie ein eigenes Bild, gilt das immer: Die
// Kamera schneidet auf die Endansicht oder steht schon dort. Eine Sequenz ohne eigenes Bild läuft weiter wie sonst, außer es schneidet
// trotzdem. Wechselt dabei der Raum ohne Tür, gilt es erst an der Schwelle: Bis dahin ist noch der alte zu sehen.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { castOf } from "@engine/core/scene/placement.ts";
import type { WorldContext } from "../../world/context.ts";
import { actorKey } from "./scenes/plays/figure.ts";

export type CatchUp = {
  /**
   * Muss das Bild jetzt ans Ziel, auch wenn die Kamera dafür nicht springt? Dann steht auch die Folgekamera sofort am neuen Platz, statt
   * hinzugleiten. Das gilt auch, wenn die Sequenz ohne eigenes Bild in denselben Raum zurückführt. Einmal je Bild, vor `update`.
   */
  due(): boolean;
  /** Jedes Bild einmal, wenn die Kamera steht. `cut`: In diesem Bild springt sie. Sagt, ob der Raum gerade ans Ziel kam. */
  update(cut: boolean): boolean;
  dispose(): void;
};

/** Stellt alle im Bild dorthin, wo der Kern sie hat. Sonst liefe die Spielfigur nach dem Überspringen noch dorthin, und die Folgekamera mit ihr. */
export function standAtHome({ stage, actor }: Pick<WorldContext, "stage" | "actor">, player: boolean): void {
  for (const key of [...(player ? [PLAYER] : []), ...castOf(stage.active.def).map(actorKey)]) {
    const body = actor(key), home = body?.home?.();
    if (home) body!.place(home, { snap: true });
  }
}

/** `coded`: Hat diese Sequenz eine Szene im Code? Die aus `szenen.json` findet sie selbst. */
export function createCatchUp({ host, stage, events, camera }: Pick<WorldContext, "host" | "stage" | "events" | "camera">, coded: (cutscene: string) => boolean): CatchUp {
  const { state, events: core } = host.runtime;
  /** Laufende Sequenzen mit eigenem Bild. Beim Beginn gemerkt: Am Ende steht der Kern womöglich schon in einem anderen Raum. */
  const pictured = new Set<string>();
  /** `own`: Die übersprungene hatte ein eigenes Bild. `veiled`: Der Raum wechselt ohne Tür. `beyond`: Seit diesem Bild ist dabei der neue da. */
  let skipped = false, own = false, riding = false, veiled = false, beyond = false, back = false;
  const skip = () => { skipped = true; own ||= pictured.size > 0; };
  const offs = [
    core.on("cutsceneStarted", ({ cutscene: id }) => {
      const scene = stage.worlds.get(state.room)?.scenes[id];
      if (coded(id) || (scene?.on === "cutscene" && scene.shots.some(({ path }) => path !== "standard"))) pictured.add(id);
    }),
    core.on("cutsceneEnded", (e) => { if (e.skipped) skip(); pictured.delete(e.cutscene); }),
    // Endet mit der Sequenz das Spiel, meldet der Kern ihr Ende nicht mehr.
    host.onCommand((command, { ok }) => { if (ok && state.ended && command.type === "skip" && !command.line) skip(); }),
    core.on("roomEntered", ({ room }) => { back = !riding && room === stage.active.id; }),
    events.on("transit", ({ phase, passage }) => { riding = phase !== "end"; veiled = riding && passage !== undefined; beyond ||= phase === "threshold" && veiled; }),
  ];
  return {
    due: () => skipped && !veiled && (own || back),
    update(cut) {
      const now = skipped && (cut || beyond);
      if (now) {
        stage.catchUp(state);
        camera.userData.cut = true; // auch ohne Sprung vergisst die Kantenglättung den alten Stand
        skipped = false;
        events.emit("caughtUp", {});
      }
      skipped &&= riding;
      own &&= skipped;
      beyond = back = false;
      return now;
    },
    dispose() { for (const off of offs) off(); },
  };
}
