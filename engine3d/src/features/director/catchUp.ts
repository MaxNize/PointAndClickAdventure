// Nach einer übersprungenen Sequenz steht der Raum in dem Bild am Ziel, in dem die Kamera schneidet (FA-E-41): Der Schnitt verdeckt
// den Sprung. Schneidet sie nicht, läuft alles weiter wie sonst. Wechselt dabei der Raum ohne Tür, gilt es erst an der Schwelle:
// Bis dahin ist noch der alte zu sehen.
import type { WorldContext } from "../../world/context.ts";

export type CatchUp = {
  /** Führt die übersprungene Sequenz in denselben Raum zurück? Dann schneidet das Bild auf den neuen Platz, statt hinzugleiten. Einmal je Bild, vor `update`. */
  again(): boolean;
  /** Jedes Bild einmal, wenn die Kamera steht. `cut`: In diesem Bild springt sie. */
  update(cut: boolean): void;
  dispose(): void;
};

export function createCatchUp({ host, stage, events, camera }: Pick<WorldContext, "host" | "stage" | "events" | "camera">): CatchUp {
  const { state, events: core } = host.runtime;
  /** `riding`: Der Raum wechselt. `beyond`: Seit diesem Bild ist ohne Tür der neue da. */
  let skipped = false, riding = false, beyond = false, back = false;
  const offs = [
    core.on("cutsceneEnded", (e) => { skipped ||= e.skipped; }),
    // Endet mit der Sequenz das Spiel, meldet der Kern ihr Ende nicht mehr. Lief sie bis zum Schluss, schneidet dann nichts.
    core.on("gameEnded", () => { skipped = true; }),
    core.on("roomEntered", ({ room }) => { back = !riding && room === stage.active.id; }),
    events.on("transit", ({ phase, passage }) => { riding = phase !== "end"; beyond ||= phase === "threshold" && passage !== undefined; }),
  ];
  return {
    again: () => skipped && back,
    update(cut) {
      if (skipped && (cut || beyond)) {
        stage.catchUp(state);
        camera.userData.cut = true; // auch bei einem kurzen Sprung vergisst die Kantenglättung den alten Stand
        skipped = false;
        events.emit("caughtUp", {});
      }
      skipped &&= riding;
      beyond = back = false;
    },
    dispose() { for (const off of offs) off(); },
  };
}
