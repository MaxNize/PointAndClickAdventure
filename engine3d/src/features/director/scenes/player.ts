// Spielt die Szenen aus szenen.json (FA-E-41): Kamera, Bildwerte und Marken. Was geschieht und wie lange es dauert, bestimmt der Spielkern,
// hier entsteht nur das Bild dazu. Beschreibung: docs/vertrag/szene.md, Ablauf und Sonderfälle: docs/kamera.md.
import type { WorldContext } from "../../../world/context.ts";
import type { CameraGoal } from "../../../world/viewCamera.ts";
import { calmMotion } from "../../../app/motion.ts";
import type { Desk } from "../desk.ts";
import type { SceneCamera } from "../scene.ts";
import { createSceneRide } from "./sceneRide.ts";
import { createTurns, type Part } from "./turns.ts";

/** So lange (ms) darf zwischen zwei Szenen nichts laufen, ohne dass die Kamera heimkehrt */
const PAUSE = 250;

export type PlayerContext = Pick<WorldContext, "host" | "stage" | "events">;
/** Knöpfe und Inventar, Sprechblasen bleiben (ui/game3d.css) */
const showUi = (on: boolean) => { globalThis.document?.documentElement?.toggleAttribute("data-scene-no-ui", !on); };

export function createScenePlayer({ host, stage, events }: PlayerContext, desk: Desk, home: () => CameraGoal, { ui = showUi, calm = calmMotion } = {}): SceneCamera {
  const { state } = host.runtime, turns = createTurns({ host, stage }), ride = createSceneRide(desk, () => host.clock, home, calm);
  /** Die letzte Szene ist vorbei, ihr Bild wartet kurz auf eine nächste. */
  let left: { at: number; skipped: boolean } | undefined, stays = false;

  /** Räumt die Szene ab, je Szene genau einmal. Ihre Kamera bleibt, bis jemand sie freigibt. */
  const finish = () => {
    const { now } = turns;
    if (!now) return;
    left = now.over ?? { at: host.clock, skipped: false };
    turns.close();
    stage.marks.set(now.id, []);
    if (!ride.held) ui(turns.next?.scene.ui !== false);
  };
  const release = (cut: boolean) => { try { ride.release(cut); } finally { left = undefined; ui(true); } };
  const start = () => {
    finish();
    const part = turns.next!, joins = left !== undefined && part.begin - left.at <= PAUSE;
    turns.advance();
    ride.begin(part, stage.plan(part.room), joins);
    left = undefined;
    ui(part.scene.ui !== false);
  };
  const play = () => {
    if (turns.next?.room === stage.active.id) start();
    const { now } = turns;
    if (stays) return;
    if (now && !now.over && !state.ended) {
      stage.marks.set(now.id, now.anchors.reached(now.time()));
      return ride.update();
    }
    if (now?.scene.back === "stay" && state.ended) return stay(now);
    finish();
    settle();
  };
  /** Mit der Szene ist das Spiel zu Ende: Alles steht auf dem Endstand, auch nach schnellen Klicks. */
  const stay = ({ id, scene }: Part) => {
    stays = true;
    stage.marks.set(id, Object.keys(scene.marks ?? {}));
    ride.rest();
  };
  const settle = () => {
    if (left && (left.skipped || state.ended || host.clock - left.at > PAUSE)) release(left.skipped);
  };

  /** Ein Fehler darf die Bildschleife nie beenden (app/startGame.ts), auch keiner beim Abräumen. */
  const attempt = (step: () => void): boolean => {
    try { step(); return true; } catch (error) { console.error("Szene abgebrochen, das Spiel läuft weiter:", error); return false; }
  };

  const off = events.on("transit", ({ phase, to, passage }) => {
    if (phase === "start") turns.enter(to);
    // Ohne Tür bleibt das letzte Bild samt allem, was die Szene zeigt, bis der neue Raum da ist. Eine Fahrt durch die Tür braucht freie Figuren.
    if (phase === "threshold" || (phase === "start" && !passage)) {
      ride.reset();
      attempt(finish);
      left = undefined;
      ui(turns.next?.scene.ui !== false); // auch wenn die Szene schon vorbei war und nur ihr Bild noch stand
    }
  });
  return {
    update() {
      if (!ride.broken && attempt(play)) return;
      attempt(finish);
      attempt(() => release(true));
    },
    reset() { ride.reset(); left = undefined; },
    dispose() { off(); stage.marks.clear(); turns.dispose(); ui(true); },
  };
}
