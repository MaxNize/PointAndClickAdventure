// Nahaufnahme der Büste: Sieht Lio Professor Polygon an, fährt die Kamera heran und in einem Bogen um ihn
// herum. Das hohle Gesicht dreht sich dabei scheinbar mit. Verraten wird das erst in Lios zweitem Satz, das Bild bleibt deshalb
// immer im Bereich, in dem die Täuschung hält. Jeder Befehl des Spielers bricht ab.
import { MathUtils } from "three";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { smooth, type Claim, type Desk, type Shot } from "./desk.ts";
import type { SceneCamera } from "./scene.ts";

/** So fängt Lios erster Satz beim Ansehen an (content3d/rooms/galerie, `hotspot-bueste`). */
export const BUST_LINE = "Professor Polygon, Erfinder";
/** Bogen um die Achse der Büste: Grad von `from` nach `to`, 0 ist genau von vorn, positiv von ihr aus links. Dauer und Beginn in s nach dem ersten Wort. */
export const ARC = { from: 7.5, to: -7.5, at: 1.7, sec: 4.6 } as const;
/** Heranfahren und Rückfahrt (s) */
const NEAR_SEC = 2.2, BACK_SEC = 1.6, ABORT_SEC = 0.6;
/** Abstand (m), Höhe von Kamera und Blickpunkt (m), Bildwinkel. Der Blick geht um `aside` m links an der Büste vorbei, damit Lio mit ins Bild passt. Ohne Unschärfe: Sie läge auf der Nase, die in Wahrheit am weitesten weg ist. */
const VIEW = { reach: 2.1, eye: 1.6, look: 1.52, aside: 0.2, fov: 34 } as const;
/** Bei „Bewegung verringern“: ein stehendes Bild, leicht von der Seite */
const CALM_DEG = 4;

/** Winkel der Kamera zur Zeit `t` in Grad */
export const arcAt = (t: number) => MathUtils.lerp(ARC.from, ARC.to, smooth((t - ARC.at) / ARC.sec));

export function createBustCamera({ host, stage }: Pick<WorldContext, "host" | "stage">, desk: Desk): SceneCamera {
  const { runtime } = host, { state } = runtime;
  let claim: Claim | undefined, t = 0, calm = false, said: string | undefined;
  const stop = (sec: number) => { claim?.release(calm ? 0 : sec); claim = undefined; };
  const off = host.onCommand(({ type }) => { if (type !== "save") stop(ABORT_SEC); });

  const start = () => {
    const { frame, world } = stage.active, bust = world.assets.find((a) => a.id === "bueste");
    if (!bust?.at) return;
    calm = calmMotion();
    t = 0;
    claim = desk.claim("bueste", 20);
    const [x, y] = bust.at;
    const shot = (): Shot => {
      const a = ((bust.rotationY ?? 0) + (calm ? CALM_DEG : arcAt(t))) * MathUtils.DEG2RAD, [sin, cos] = [Math.sin(a), Math.cos(a)], reach = VIEW.reach / METERS_PER_UNIT, aside = VIEW.aside / METERS_PER_UNIT;
      return { position: frame.toWorld([x + sin * reach, y + cos * reach], VIEW.eye), target: frame.toWorld([x - cos * aside, y + sin * aside], VIEW.look), fov: VIEW.fov };
    };
    if (calm) claim.cut(shot); else claim.move({ to: shot, sec: NEAR_SEC });
  };

  return {
    update(dt) {
      const speech = state.speech, text = speech?.actor === PLAYER ? speech.text : undefined;
      if (text !== said) { said = text; if (text?.startsWith(BUST_LINE) && stage.active.id === "galerie") { stop(0); start(); } }
      if (!claim) return;
      t += dt;
      // Beide Sätze sind gesagt.
      if (!runtime.busy) stop(BACK_SEC);
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; },
    dispose: off,
  };
}
