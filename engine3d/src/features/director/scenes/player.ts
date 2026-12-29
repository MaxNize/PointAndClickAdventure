// Spielt die Szenen aus szenen.json (FA-E-41): Kamera, Bildwerte, Marken und Bausteine. Was geschieht und wie lange es dauert, bestimmt der Spielkern,
// hier entsteht nur das Bild dazu. Beschreibung: docs/vertrag/szene.md, Ablauf und Sonderfälle: docs/kamera.md.
import type { WorldContext } from "../../../world/context.ts";
import type { GameBlocks } from "../../../world/gameExtras.ts";
import type { CameraGoal } from "../../../world/viewCamera.ts";
import { calmMotion } from "../../../app/motion.ts";
import type { Desk, Shot } from "../desk.ts";
import type { SceneCamera } from "../scene.ts";
import { createPlays } from "./plays/index.ts";
import { createOwnBlocks } from "./plays/own.ts";
import { createSceneRide } from "./sceneRide.ts";
import { createTurns, type Part } from "./turns.ts";

/** So lange (ms) darf zwischen zwei Szenen nichts laufen, ohne dass die Kamera heimkehrt */
const PAUSE = 250;

export type PlayerContext = Pick<WorldContext, "host" | "stage" | "events" | "actor" | "camera">;
export type ScenePlayer = SceneCamera & { /** Der Raum ist vorgewärmt. */ warmed(room: string): void; /** Bei „Bewegung verringern“ das erste Bild der Szene, die im neuen Raum wartet. Darauf endet der Raumwechsel, statt danach noch zu schneiden. */ arrival(): Shot | undefined; /** Belichtung, mit der die Szene beginnt, die im neuen Raum wartet, 1 ohne Szene */ opens(): number };
/** Knöpfe und Inventar, Sprechblasen bleiben. `last`: Endet das Spiel in dieser Szene, bleibt ihr Bild frei, von der Endkarte kommt nur der Knopf (ui/game3d.css). */
const showUi = (on: boolean, last = false) => { const root = globalThis.document?.documentElement; root?.toggleAttribute("data-scene-no-ui", !on); root?.toggleAttribute("data-scene-stays", last); };

export function createScenePlayer({ host, stage, events, actor, camera }: PlayerContext, desk: Desk, home: () => CameraGoal, blocks?: GameBlocks, { ui = showUi, calm = calmMotion } = {}): ScenePlayer {
  const { state } = host.runtime, turns = createTurns({ host, stage }), ride = createSceneRide(desk, () => host.clock, home, calm, () => camera.aspect);
  const own = createOwnBlocks(stage, blocks), plays = createPlays({ host, stage, actor }, own);
  /** Die letzte Szene ist vorbei, ihr Bild wartet kurz auf eine nächste. */
  let left: { at: number; skipped: boolean } | undefined, stays = false;
  /** Szene, deren Figuren während eines Raumwechsels schon am Anfang stehen */
  let waiting: Part | undefined, byDoor = false;
  /** Der Raum wechselt, bis einschließlich des ersten Bildes danach: Darin stellt `actors.reset` alle an ihren Platz im Kern, und `wait` gleich wieder an den Anfang. */
  let passing = false;

  const skipped = () => turns.now?.over?.skipped ?? false;
  /** Räumt die Szene ab, je Szene genau einmal. Ihre Kamera bleibt, bis jemand sie freigibt. */
  const finish = (cut = skipped()) => {
    const { now, next } = turns;
    if (!now) return;
    left = now.over ?? { at: host.clock, skipped: false };
    turns.close();
    stage.marks.set(now.id, []);
    if (!ride.held) ui(next?.scene.ui !== false);
    plays.end(now, { cut, next: next && next.room === now.room ? next.scene : undefined });
  };
  const release = (cut: boolean) => { try { ride.release(cut); } finally { left = undefined; ui(true); } };
  const start = () => {
    finish();
    const part = turns.next!, joins = left !== undefined && part.begin - left.at <= PAUSE;
    turns.advance();
    ride.begin(part, stage.plan(part.room), joins, left?.skipped);
    left = undefined;
    ui(part.scene.ui !== false, part.scene.back === "stay");
  };
  const play = () => {
    if (turns.next?.room === stage.active.id) start();
    const { now } = turns;
    if (stays) return;
    if (now && !now.over && !state.ended) {
      stage.marks.set(now.id, now.anchors.reached(now.time()));
      ride.update();
      return plays.update(now, () => ride.exposure);
    }
    if (now?.scene.back === "stay" && state.ended) return stay(now);
    finish();
    settle();
  };
  /** Mit der Szene ist das Spiel zu Ende: Alles steht auf dem Endstand, auch nach schnellen Klicks. */
  const stay = (part: Part) => {
    stays = true;
    stage.marks.set(part.id, Object.keys(part.scene.marks ?? {}));
    plays.rest(part, ride.rest());
  };
  const settle = () => {
    if (left && (left.skipped || state.ended || host.clock - left.at > PAUSE)) release(left.skipped);
  };

  /** Ein Fehler darf die Bildschleife nie beenden (app/startGame.ts), auch keiner beim Abräumen. */
  const attempt = (step: () => void): boolean => {
    try { step(); return true; } catch (error) { console.error("Szene abgebrochen, das Spiel läuft weiter:", error); return false; }
  };

  const changes = (room: string) => passing || stage.active.id !== room;
  /** Figuren der wartenden Szene stehen ab dem Beginn der Sequenz am Anfang, sonst sprängen sie nach der Fahrt. Durch eine Tür geht die Spielfigur selbst. */
  const wait = (room: string) => {
    const next = turns.next?.room === room ? turns.next : undefined;
    if (waiting && waiting !== turns.next && waiting !== turns.now) plays.end(waiting, { cut: true, next: next?.scene });
    waiting = next;
    // Ohne Raumwechsel beginnt die Szene noch in diesem Bild. Dann geht und dreht sich jeder von dort aus, wo er steht.
    if (next && changes(room)) plays.wait(next, !byDoor && stage.active.id === room);
  };

  const off = events.on("transit", ({ phase, to, passage }) => {
    if (phase === "start" || phase === "wait") { turns.enter(to); byDoor = !passage; passing = true; }
    // Ohne Tür bleibt das letzte Bild samt allem, was die Szene zeigt, bis der neue Raum da ist. Eine Fahrt durch die Tür braucht freie Figuren.
    if (phase === "threshold" || (phase === "start" && !passage)) {
      ride.reset();
      attempt(() => finish(true));
      left = undefined;
      ui(turns.next?.scene.ui !== false); // auch wenn die Szene schon vorbei war und nur ihr Bild noch stand
    }
  });
  return {
    room(room) {
      const built = own.room(room);
      return { update: () => { attempt(() => { if (room.id === host.runtime.state.room) wait(room.id); }); }, dispose() { built?.dispose(); } };
    },
    warmed: own.warmed,
    arrival() {
      const { next } = turns;
      if (!calm() || next?.room !== stage.active.id) return undefined;
      // Lässt es sich nicht rechnen, meldet das gleich die Szene selbst.
      try { return ride.first(next, stage.plan(next.room)); } catch { return undefined; }
    },
    opens() { const { next } = turns; return next && !next.over ? ride.opens(next) : 1; },
    update() {
      passing = false; // `wait` lief schon, die Regie ruht während des Wechsels
      if (!ride.broken && attempt(play)) return;
      attempt(() => finish(true));
      attempt(() => release(true));
    },
    reset() { ride.reset(); left = undefined; },
    dispose() { off(); attempt(() => finish(true)); stage.marks.clear(); turns.dispose(); ui(true); },
  };
}
