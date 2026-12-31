// Schattenbilder eines Epilogs an der Wand des Raums (FA-E-79, docs/vertrag/schattenbild.md). Was zu sehen ist, sagt der Kern, wo und wie,
// steht in szenen.json unter `epilogs`. Text und Knopf zeichnet die Oberfläche (src/engine/render/Epilog).
import { peekEpilog, readEpilog, type EpilogView } from "@engine/core/epilogs/epilog.ts";
import { MathUtils, Vector2, type Texture } from "three/webgpu";
import { calmMotion } from "../../../app/motion.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { WorldContext } from "../../../world/context.ts";
import type { StageRoom } from "../../../world/stage.ts";
import { smooth, type Claim, type Desk, type Shot } from "../desk.ts";
import type { SceneCamera } from "../scene.ts";
import { toWorld } from "../scenes/sceneRide.ts";
import type { Want } from "./layout.ts";
import { createWall, type Wall } from "./wall.ts";

/** Tempo der Kamera im Mittel (m/s) und Grenzen der Fahrt (s) */
const PACE = 1.3, RIDE = [2.6, 5] as const;
/** Über den Szenen, unter der Eröffnung */
const RANK = 25;
/** Ohne Bild bleibt die Wand hell und leer, der Text läuft weiter. */
const EMPTY: Want["figures"] = [];
/** Höhe des fertigen Bilds, für die die volle Schärfe der Zeichnung reicht. Kleinere brauchen weniger, höchstens die Hälfte. */
const FULL = 1440;

type Hung = { id: string; room: StageRoom; look: EpilogLook; wall: Wall };

function shotOf(room: StageRoom, name: string): Shot {
  const { position, target, fov } = room.world.cameras[name]!, goal = toWorld(room, target);
  return { position: toWorld(room, position), target: goal, focus: goal, fov };
}

const secFor = (from: Shot, to: Shot) => MathUtils.clamp(from.position.distanceTo(to.position) / PACE, ...RIDE);

/**
 * Kamera zur Wand und zurück: aus dem freien Spiel eine ruhige Fahrt, aus einem Gespräch oder einer Szene ein Schnitt. Startet ein Epilog
 * gleich den nächsten an einer anderen Wand, fährt sie weiter. Ist sie noch unterwegs, schneidet sie, sonst hielte sie mitten in der Fahrt.
 */
export function createRide(desk: Desk, /** Läuft gerade ein Gespräch oder eine Szene? Beide haben nicht immer eine eigene Kamera. */ told: () => boolean = () => false) {
  let claim: Claim | undefined, back = 0, at: { epilog: string; shot: Shot } | undefined;
  const cuts = () => calmMotion() || (claim ? !claim.arrived : told() || desk.owner !== undefined);
  return {
    begin(epilog: string, shot: Shot) {
      if (at?.epilog === epilog) return;
      const cut = cuts(), first = !claim;
      claim ??= desk.claim("epilog", RANK);
      const sec = secFor(at?.shot ?? claim.under(), shot);
      if (cut) claim.cut(shot); else claim.move({ to: shot, sec, ease: smooth });
      if (first) back = cut ? 0 : sec;
      else if (back > 0) back = secFor(claim.goal(), shot);
      at = { epilog, shot };
    },
    /** Rückgabe: Hat sie gerade geschnitten? Eine Fahrt zurück ist kein Schnitt. */
    end(): boolean {
      const cut = claim !== undefined && back === 0;
      claim?.release(back);
      claim = at = undefined;
      return cut;
    },
    forget() { claim = at = undefined; },
  };
}

export function createEpilogs({ host: { runtime }, stage, renderer }: Pick<WorldContext, "host" | "stage" | "renderer">, desk: Desk): SceneCamera {
  const { state } = runtime, hung = new Set<Hung>(), ride = createRide(desk, () => state.dialog !== undefined || state.cutscenes.length > 0);
  /** Nach `endGame` bleibt das letzte Bild unter dem Ende stehen. */
  let last: (Want & { id: string }) | undefined;
  const wantOf = ({ picture, figures }: EpilogView): Want => ({ picture, figures: figures ?? EMPTY });
  /** Das nächste Bild, damit die Wand es vorab zeichnen kann */
  const next = () => { const view = state.ended ? undefined : peekEpilog(runtime.content, state); return view && wantOf(view); };
  const options = { upload: (t: Texture) => renderer.initTexture(t), sharp: () => MathUtils.clamp(renderer.getDrawingBufferSize(new Vector2()).y / FULL, 0.5, 1), calm: calmMotion };
  const now = () => {
    if (state.ended) return last;
    const view = readEpilog(runtime.content, state);
    return (last = view && { id: view.def.id, ...wantOf(view) });
  };
  return {
    room(room) {
      const mine = Object.entries(room.world.epilogs).map(([id, look]): Hung => ({ id, room, look, wall: createWall(look, room.world.cameras[look.camera]!, options) }));
      for (const h of mine) { room.group.add(h.wall.mesh); hung.add(h); }
      return mine.length ? { dispose() { for (const h of mine) { hung.delete(h); h.wall.dispose(); } } } : undefined;
    },
    update(dt) {
      if (hung.size === 0) return;
      const view = now(), on = [...hung].find((h) => h.id === view?.id && h.room.id === stage.active.id);
      if (on) ride.begin(on.id, shotOf(on.room, on.look.camera)); else if (ride.end()) for (const h of hung) h.wall.cut();
      for (const h of hung) h.wall.update(dt, h === on ? view : undefined, next);
    },
    reset() { ride.forget(); },
    dispose() { ride.forget(); },
  };
}
