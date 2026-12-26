// Ankunft in der Galerie. Die Türfahrt endet an der Ansicht `einfahrt`, von da gleitet die Kamera auf die Standardansicht.
// Spricht Kolben vom großen Gemälde, geht sie auf der Mittelachse darauf zu und wieder zurück. Sieht Lio beim zweiten Wanderer in
// die Sonne, zeigt ein festes Bild sie über seine Schulter. Jeder Befehl des Spielers bricht ab.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { Vec3 } from "../../world/schema.ts";
import { arrivalGoal, lifted, type CameraGoal } from "../../world/viewCamera.ts";
import type { WorldContext } from "../../world/context.ts";
import { glide, smooth, type Claim, type Desk } from "./desk.ts";

/** Sekunden: stehen, gleiten */
export const REVEAL = { hold: 0.25, glide: 2.3 } as const;
/** Auf das Gemälde zu: Weg nach vorn (m), Dauer im Ganzen und davon stehend am nächsten Punkt (s), Blickpunkt dort (raumlokal, m) */
export const APPROACH = { by: 2.5, sec: 4.6, hold: 0.8, look: [4.8, 1.75, 0] as Vec3 } as const;
/** So fängt Kolbens Zeile an, zu der die Kamera herangeht (content3d/rooms/galerie, `onEnter`). */
export const FRAME_LINE = "Das große Gemälde";
/** Lios Sätze am zweiten Wanderer (`hotspot-wanderer-mitte`), zu denen die Sonne im Bild steht */
export const SUN_LINES = ["Genauso groß wie der erste.", "Er sieht nur die Sonne."] as const;
/** Über Lios und des Wanderers Schulter zur Sonne, raumlokale Meter. In `sec` Sekunden schiebt sich die Kamera um `push` m vor. */
export const SUN = { position: [6.3, 1.95, -7.4] as Vec3, target: [6.05, 1.75, -22] as Vec3, fov: 42, push: 0.5, sec: 9 } as const;
/** Nach einem Klick geht es so schnell zur Folgekamera zurück (s). */
const ABORT_SEC = 0.45;

export type GalleryCamera = { arrive(): void; update(dt: number): void; reset(): void; dispose(): void };

/** `follow`: Bild der Folgekamera, auf dem beide Fahrten enden */
export function createGalleryCamera({ host, stage, camera }: Pick<WorldContext, "host" | "stage" | "camera">, desk: Desk, follow: () => CameraGoal): GalleryCamera {
  const { state } = host.runtime;
  let run: { claim: Claim; t: number; end: number; gliding: boolean; /** bis alles gesagt ist */ whileBusy?: boolean } | undefined, said: string | undefined;
  const stop = (sec: number) => { run?.claim.release(sec); run = undefined; };
  const off = host.onCommand(({ type }) => { if (type !== "save") stop(run?.whileBusy ? 0 : ABORT_SEC); });

  const local = ([x, y, z]: Vec3) => stage.active.frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);

  const approach = () => {
    if (calmMotion()) return;
    const claim = desk.claim("heran", 20), mine = { claim, t: 0, end: APPROACH.sec, gliding: true }, look = local(APPROACH.look), ahead = local([0, 0, -APPROACH.by]).sub(local([0, 0, 0]));
    claim.cut(() => {
      const { position, target, fov } = follow(), k = smooth(Math.min(mine.t, APPROACH.sec - mine.t) / ((APPROACH.sec - APPROACH.hold) / 2));
      return { position: position.clone().addScaledVector(ahead, k), target: target.clone().lerp(look, k), fov };
    });
    run = mine;
  };

  /** Schnitt hin und zurück: Dazwischen läge eine halbe Drehung um Lio. */
  const sun = () => {
    const claim = desk.claim("sonne", 20), mine = { claim, t: 0, end: Infinity, gliding: true, whileBusy: true }, still = calmMotion();
    const from = local(SUN.position), target = local(SUN.target), way = target.clone().sub(from).setLength(SUN.push);
    claim.cut(() => ({ position: from.clone().addScaledVector(way, still ? 0 : glide(mine.t / SUN.sec)), target, fov: SUN.fov }));
    run = mine;
  };

  return {
    /** Der Raumwechsel ist zu Ende. Bei „Bewegung verringern“ steht die Kamera schon auf der Standardansicht. */
    arrive() {
      const { frame, view, world } = stage.active, { player } = state;
      if (!world.cameras.einfahrt || calmMotion()) return;
      const claim = desk.claim("einfahrt", 20);
      claim.cut(lifted(arrivalGoal(frame, view, world, [player.x, player.y]), camera.aspect));
      run = { claim, t: 0, end: REVEAL.hold + REVEAL.glide, gliding: false };
    },
    update(dt) {
      const text = state.speech?.text;
      if (text !== said) {
        said = text;
        const here = stage.active.id === "galerie" ? text : undefined;
        if (here?.startsWith(FRAME_LINE)) { stop(0); approach(); }
        else if (state.speech?.actor === PLAYER && SUN_LINES.some((l) => here?.startsWith(l))) { stop(0); sun(); }
      }
      if (!run) return;
      run.t += dt;
      if (!run.gliding && run.t >= REVEAL.hold) { run.gliding = true; run.claim.move({ to: follow, sec: REVEAL.glide }); }
      if (run.t >= run.end || (run.whileBusy && !host.runtime.busy)) stop(0);
    },
    reset() { run = undefined; },
    dispose: off,
  };
}
