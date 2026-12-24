// Das Finale in der Rotunde: Das Tor geht vor der Kamera auf, dahinter die Nacht. Kolben kündigt an, von der Nacht aus sieht man
// beide. Mit Funkenpulver geht der Blick mit den Raketen in die Kuppel, ohne rückt er an die eine Wunderkerze auf dem Putto.
// Vor „Meine Damen und Herren“ steht die Kamera bei Kolben, nach der Verbeugung fährt sie zurück auf das Schlussbild, und dort bleibt sie.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Vec3 } from "../../world/schema.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Desk, Shot } from "./desk.ts";
import { createScene, type SceneCamera, type SceneContext } from "./scene.ts";

type View = { position: Vec3; target: Vec3; fov: number };
/** Raumlokale Meter. Der Brunnen steht bei x 5 bis 7, z 4,3 bis 6,3, sein Putto ist 1,9 m hoch. */
export const FINALE = {
  /** Dicht vor dem Tor, dann hinaus in die Nacht */
  gate: { position: [6, 1.7, 3.95], target: [6, 1.6, 0], fov: 40 },
  night: { position: [6, 1.75, 2.5], target: [6, 1.68, 0], fov: 36 },
  /** Vom Tor zurück in die Halle: Kolben, Putto, Lio */
  hosts: { position: [6.05, 1.3, 2.25], target: [6.05, 1.42, 6.5], fov: 45 },
  hostsEnd: { position: [6.05, 1.3, 2.4], target: [6.05, 1.42, 6.5], fov: 43 },
  sparkler: { position: [6.25, 1.72, 3.5], target: [6.05, 1.78, 5.3], fov: 40 },
  /** Hinter beiden, die Raketen steigen neben ihnen auf */
  launch: { position: [6, 1.5, 11], target: [6, 2.6, 4], fov: 52 },
  dome: { position: [6, 1.4, 10.6], target: [6, 6.1, 4], fov: 60 },
  /** Kolben vor dem offenen Tor */
  farewell: { position: [8.95, 1.5, 10], target: [8, 1.45, 6.5], fov: 34 },
  farewellEnd: { position: [8.7, 1.5, 9.3], target: [7.95, 1.42, 6.5], fov: 34 },
  /** Schlussbild unter dem Endbildschirm: Tor, beide Figuren, Feuerwerk */
  end: { position: [6, 1.9, 12.9], target: [6, 3.0, 0], fov: 45 },
} satisfies Record<string, View>;

export function createFinaleCamera(ctx: SceneContext, desk: Desk): SceneCamera {
  const { state } = ctx.host.runtime, { flags } = state;
  const shot = (name: keyof typeof FINALE): Shot => {
    const { position, target, fov } = FINALE[name], at = ([x, y, z]: Vec3) => ctx.stage.active.frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
    return { position: at(position), target: at(target), fov };
  };
  const says = (actor: string) => () => state.speech?.actor === actor;
  const big = () => flags.has("foyer.feuerwerk-gross");
  return createScene(ctx, desk, {
    cutscene: "finale", stay: () => shot("end"),
    beats: [
      { go: (c) => { c.cut(shot("gate")); c.move({ to: shot("night"), sec: 5 }); } },
      { when: says("figur-kolben"), go: (c) => { c.cut(shot("hosts")); c.move({ to: shot("hostsEnd"), sec: 3 }); } },
      {
        when: () => big() || flags.has("foyer.feuerwerk-klein"),
        go: (c) => { if (big()) { c.cut(shot("launch")); c.move({ to: shot("dome"), sec: 2.8 }); } else c.move({ to: shot("sparkler"), sec: 6 }); },
      },
      // Der Satz der Spielfigur ist der letzte vor den drei Sekunden Pause. In ihr kommt die Kamera zu Kolben, ehe sie spricht.
      { when: says(PLAYER), go: () => {} },
      { when: () => state.speech === undefined, go: () => {} },
      { after: 1.1, go: (c) => (big() ? c.move({ to: shot("farewell"), sec: 1.8 }) : c.cut(shot("farewell"))) },
      { when: says("figur-kolben"), go: (c) => c.move({ to: shot("farewellEnd"), sec: 13 }) },
      // Sie richtet sich auf, die Kamera ist zurück, ehe die Spielfigur die Arme hochreißt.
      { when: () => state.animating.has("figur-kolben"), go: () => {} },
      { after: 1.2, go: (c) => c.move({ to: shot("end"), sec: 1.7 }) },
    ],
  });
}
