// Schattenbilder eines Epilogs an der Wand des Raums (FA-E-79, docs/vertrag/schattenbild.md). Was zu sehen ist, sagt der Kern, wo und wie,
// steht in szenen.json unter `epilogs`. Text und Knopf zeichnet die Oberfläche (src/engine/render/Epilog).
import { readEpilog, type Shadow } from "@engine/core/epilogs/epilog.ts";
import { MathUtils } from "three/webgpu";
import { calmMotion } from "../../../app/motion.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { smooth, type Claim, type Desk, type Shot } from "../desk.ts";
import type { SceneCamera, SceneContext } from "../scene.ts";
import { toWorld } from "../scenes/sceneRide.ts";
import { createWall, type Wall } from "./wall.ts";

/** Tempo der Kamera im Mittel (m/s) und Grenzen der Fahrt (s) */
const PACE = 1.3, RIDE = [2.6, 5] as const;
/** Über den Szenen, unter der Eröffnung */
const RANK = 25;
/** Ohne Bild bleibt die Wand hell und leer, der Text läuft weiter. */
const EMPTY: readonly Shadow[] = [];

type Hung = { id: string; room: StageRoom; look: EpilogLook; wall: Wall };

function shotOf(room: StageRoom, name: string): Shot {
  const { position, target, fov } = room.world.cameras[name]!, goal = toWorld(room, target);
  return { position: toWorld(room, position), target: goal, focus: goal, fov };
}

/** Kamera zur Wand und zurück: aus dem freien Spiel eine ruhige Fahrt, aus einem Gespräch oder einer Szene ein Schnitt */
function createRide(desk: Desk) {
  let claim: Claim | undefined, back = 0;
  return {
    begin(shot: Shot) {
      if (claim) return;
      const cut = desk.owner !== undefined || calmMotion();
      claim = desk.claim("epilog", RANK);
      const from = claim.under().position, sec = MathUtils.clamp(from.distanceTo(shot.position) / PACE, ...RIDE);
      if (cut) claim.cut(shot); else claim.move({ to: shot, sec, ease: smooth });
      back = cut ? 0 : sec;
    },
    end() { claim?.release(back); claim = undefined; },
    forget() { claim = undefined; },
  };
}

export function createEpilogs({ host: { runtime }, stage }: Pick<SceneContext, "host" | "stage">, desk: Desk): SceneCamera {
  const { state } = runtime, hung = new Set<Hung>(), ride = createRide(desk);
  /** Nach `endGame` bleibt das letzte Bild unter dem Ende stehen. */
  let last: { id: string; figures: readonly Shadow[] } | undefined;
  const now = () => {
    if (state.ended) return last;
    const view = readEpilog(runtime.content, state);
    return (last = view && { id: view.def.id, figures: view.figures ?? EMPTY });
  };
  return {
    room(room) {
      const mine = Object.entries(room.world.epilogs).map(([id, look]): Hung => ({ id, room, look, wall: createWall(look) }));
      for (const h of mine) { room.group.add(h.wall.mesh); hung.add(h); }
      return mine.length ? { dispose() { for (const h of mine) { hung.delete(h); h.wall.dispose(); } } } : undefined;
    },
    update(dt) {
      if (hung.size === 0) return;
      const view = now(), on = [...hung].find((h) => h.id === view?.id && h.room.id === stage.active.id);
      if (on) ride.begin(shotOf(on.room, on.look.camera)); else ride.end();
      for (const h of hung) h.wall.update(dt, h === on ? view!.figures : undefined);
    },
    reset() { ride.forget(); },
    dispose() { ride.forget(); },
  };
}
