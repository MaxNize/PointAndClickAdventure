// Das Theaterstück: Die Kamera geht ins Parkett und setzt sich hinter die Stuhlreihe, rückt während des Stücks langsam an
// Kolben heran. Beim Applaus zeigt ein Gegenschuss von der Bühne, wer da klatscht: Lio und die leeren Stühle. Zu Kolbens Antwort
// sieht man beide von hinten.
import type { Vec3 } from "../../world/schema.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Desk, Shot } from "./desk.ts";
import { createScene, type SceneCamera, type SceneContext } from "./scene.ts";

/** Raumlokale Meter. `stalls`: hinter der Stuhlreihe, `near`: über den Lehnen, `house`: von der Rampe in den Saal,
 *  `applause`: vor der offenen Vorderseite */
export const THEATRE = {
  stalls: { position: [4.95, 1.42, 6.2], target: [4.65, 1.95, 1.5], fov: 50 },
  near: { position: [4.2, 1.72, 4.55], target: [3.95, 2.12, 2.1], fov: 38 },
  house: { position: [4.05, 2.35, 2.98], target: [6.0, 0.72, 5.2], fov: 50 },
  houseEnd: { position: [4.3, 2.2, 3.15], target: [6.15, 0.75, 5.2], fov: 47 },
  applause: { position: [6.9, 1.9, 8.8], target: [6.35, 1.55, 2.5], fov: 44 },
} satisfies Record<string, { position: Vec3; target: Vec3; fov: number }>;

/** Kolbens Platz auf dem Podest (theaterstueck.json) */
const STAGE_SPOT = [760, 420] as const;
/** Sekunden bis ganz nah. Das Stück dauert länger, danach ruht die Kamera. */
const APPROACH = 26;

export function createTheatreCamera(ctx: SceneContext, desk: Desk): SceneCamera {
  const { state } = ctx.host.runtime;
  const shot = (name: keyof typeof THEATRE): Shot => {
    const { position, target, fov } = THEATRE[name], at = ([x, y, z]: Vec3) => ctx.stage.active.frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
    return { position: at(position), target: at(target), fov, focus: at([STAGE_SPOT[0] * METERS_PER_UNIT, 2.3, STAGE_SPOT[1] * METERS_PER_UNIT]) };
  };
  const onStage = () => { const k = state.figures.get("figur-kolben"); return k !== undefined && Math.hypot(k.x - STAGE_SPOT[0], k.y - STAGE_SPOT[1]) < 5; };
  return createScene(ctx, desk, {
    cutscene: "theaterstueck", back: 2.6,
    beats: [
      { go: (c) => c.move({ to: shot("stalls"), sec: 3.6 }) },
      { when: onStage, go: (c) => c.move({ to: shot("near"), sec: APPROACH }) },
      { when: () => state.cutscenes.includes("applaus"), go: (c) => { c.cut(shot("house")); c.move({ to: shot("houseEnd"), sec: 4 }); } },
      { when: () => state.speech?.character === "kolben", go: (c) => c.cut(shot("applause")) },
    ],
  });
}
