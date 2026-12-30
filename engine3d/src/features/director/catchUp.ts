// Nach einer übersprungenen Sequenz steht der Raum im nächsten Bild am Ziel (FA-E-41). Hatte sie ein eigenes Bild, gilt das immer: Die
// Kamera schneidet auf die Endansicht oder steht schon dort. Eine Sequenz ohne eigenes Bild läuft weiter wie sonst, außer es schneidet
// trotzdem. Wechselt dabei der Raum ohne Tür, gilt es erst an der Schwelle: Bis dahin ist noch der alte zu sehen.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { castOf, restOf } from "@engine/core/scene/placement.ts";
import type { ActorPose, ActorView } from "../../world/actorTypes.ts";
import type { WorldContext } from "../../world/context.ts";
import { wrapAngle } from "../../world/follow.ts";
import { actorKey } from "./scenes/plays/figure.ts";

export type CatchUp = {
  /** Kam die Spielfigur seit dem letzten Bild im selben Raum neu an (`changeRoom` in den Raum, der zu sehen ist)? */
  readonly back: boolean;
  /**
   * Muss das Bild jetzt ans Ziel, auch wenn die Kamera dafür nicht springt? Dann steht auch die Folgekamera sofort am neuen Platz, statt
   * hinzugleiten. Das gilt auch, wenn die Sequenz ohne eigenes Bild in denselben Raum zurückführt. Einmal je Bild, vor `update`.
   */
  due(): boolean;
  /** Jedes Bild einmal, wenn die Kamera steht. `cut`: In diesem Bild springt sie. Sagt, ob der Raum gerade ans Ziel kam. */
  update(cut: boolean): boolean;
  dispose(): void;
};

/** Steht sie schon dort? Wer sitzt, dreht den Körper nie zu seiner Blickrichtung im Kern, da zählt nur der Ort. */
const standsAt = ({ root }: ActorView, { position, yaw }: ActorPose, sits: boolean) => root.position.distanceTo(position) < 1e-3 && (sits || Math.abs(wrapAngle(yaw - root.rotation.y)) < 0.01);

/**
 * Stellt alle im Bild dorthin, wo der Kern sie hat. Sonst liefe die Spielfigur nach dem Überspringen noch dorthin, und die Folgekamera mit ihr.
 * Wer schon dort steht, bleibt unberührt: Sonst vergäße er, wen er ansieht, etwa den Sprecher eines Gesprächs, das im selben Zug begann.
 * Durch eine Tür (`riding`) führt die Fahrt die Spielfigur. Lädt der Raum dahinter noch, ist der alte zu sehen, und der Kern nennt schon ihren
 * Platz im neuen. In beiden Fällen bleibt sie, wo sie ist. Zurück kommt, ob auch sie nun an ihrem Platz steht.
 */
export function standAtHome({ host, stage, actor }: Pick<WorldContext, "host" | "stage" | "actor">, riding: boolean): boolean {
  const { id, def } = stage.active, { state } = host.runtime, player = !riding && state.room === id;
  const stand = (key: string, sits: boolean) => {
    const body = actor(key), home = body?.home?.();
    if (home && !standsAt(body!, home, sits)) body!.place(home, { snap: true });
  };
  if (player) stand(PLAYER, false);
  for (const who of castOf(def)) stand(actorKey(who), restOf(def, who, state) !== undefined);
  return player;
}

/** `coded`: Hat diese Sequenz eine Szene im Code? Die aus `szenen.json` findet sie selbst. */
export function createCatchUp({ host, stage, events, camera }: Pick<WorldContext, "host" | "stage" | "events" | "camera">, coded: (cutscene: string) => boolean): CatchUp {
  const { state, events: core } = host.runtime;
  /** Laufende Sequenzen mit eigenem Bild, dazu die übersprungenen darin. Beim Beginn gemerkt: Am Ende steht der Kern womöglich schon in einem anderen Raum. */
  const pictured = new Set<string>();
  /** `own`: Die übersprungene hatte ein eigenes Bild. `veiled`: Der Raum wechselt ohne Tür. `beyond`: Seit diesem Bild ist dabei der neue da. */
  let skipped = false, own = false, riding = false, veiled = false, beyond = false, back = false;
  const skip = () => { skipped = true; own ||= pictured.size > 0; };
  const offs = [
    core.on("cutsceneStarted", ({ cutscene: id }) => {
      const scene = stage.worlds.get(state.room)?.scenes[id];
      if (coded(id) || (scene?.on === "cutscene" && scene.shots.some(({ path }) => path !== "standard"))) pictured.add(id);
    }),
    core.on("cutsceneEnded", (e) => {
      // Eine Sequenz in einer Sequenz: Die äußere hält womöglich noch an einer Auswahl. Erst mit ihr ist alles vorbei.
      if (state.cutscenes.length > 0) { if (!e.skipped) pictured.delete(e.cutscene); return; }
      if (e.skipped) skip();
      pictured.clear();
    }),
    // Endet mit der Sequenz das Spiel, meldet der Kern ihr Ende nicht mehr.
    host.onCommand((command, { ok }) => { if (ok && state.ended && command.type === "skip" && !command.line) skip(); }),
    core.on("roomEntered", ({ room }) => { back = !riding && room === stage.active.id; }),
    events.on("transit", ({ phase, passage }) => { riding = phase !== "end"; veiled = riding && passage !== undefined; beyond ||= phase === "threshold" && veiled; }),
  ];
  return {
    get back() { return back; },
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
