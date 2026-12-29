// Figur mit Skelett im Spiel: wählt den Clip aus dem Zustand des Kerns und dem wirklichen Tempo, führt Blick und Griff.
// Gilt für jede Figur mit GLB und Angaben in world3d/figuren/<id>.json, ohne Namen im Code.
import { Vector3 } from "three/webgpu";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import { calmMotion } from "../app/motion.ts";
import { shareSkeletons, type LoadedAsset } from "./assets.ts";
import { createCharacterRig, type FigureSpec } from "./characterRig.ts";
import type { ActorClips, FigureModel } from "./figures.ts";
import { createLagPose } from "./lagPose.ts";
import type { Rest } from "./restPose.ts";

/** Ab diesem Tempo (m/s) geht die Figur, darunter steht sie. Dazwischen bleibt es beim Alten. */
const WALK_ON = 0.3, WALK_OFF = 0.2;
/** Erst zugreifen, wenn der Körper fast steht */
const REACH_BELOW = 0.35;

/** `asset` darf mehrfach benutzt werden: Jede Figur bekommt ihr eigenes Skelett, Netz und Material bleiben gemeinsam. */
export function createRigFigure(asset: LoadedAsset, spec: FigureSpec): FigureModel {
  const root = clone(asset.root);
  shareSkeletons(root);
  const rig = createCharacterRig(root, asset.clips, spec, { plant: true, calm: calmMotion }), names = new Set(asset.clips.map((c) => c.name));
  const walk = asset.clips.find((c) => c.name === "walk"), backward = new Set(asset.clips.filter((c) => (c.userData.stride as number | undefined ?? 0) < 0).map((c) => c.name));
  const lag = spec.mirrorDelay ? createLagPose(root, spec.mirrorDelay) : undefined;
  root.updateMatrixWorld(true);
  let bubble = spec.height;
  root.traverse((o) => { if (o.userData.name === "anchor:sprechblase") bubble = o.getWorldPosition(new Vector3()).y; });
  let seat: Rest | undefined, activity: ActorActivity = "idle", clips: ActorClips = {}, walking = false, waiting: { at: Vector3; left: number } | undefined;
  /** Clip für „steht“ und „spricht“ in diesem Raum */
  const loop = (kind: keyof ActorClips) => { const own = clips[kind]; return own !== undefined && names.has(own) ? own : kind; };
  /** Was zum Zustand gehört. Unbekanntes und Gehen ohne Tempo zeigen die Ruhe. */
  const standing = () => (activity === "talk" ? { clip: loop("talk"), once: false } : activity !== "idle" && activity !== "walk" && names.has(activity) ? { clip: activity, once: true } : { clip: loop("idle"), once: false });
  const settle = () => { walking = false; waiting = undefined; rig.play(standing().clip, { fade: 0, restart: true }); rig.settle(); lag?.reset(); };
  settle();
  const model: FigureModel = {
    root, lag, height: spec.height, width: spec.maxWidth, bubble,
    setActivity(a) { activity = a; },
    setClips(next) { clips = next; },
    lookAt: (at) => rig.lookAt(at),
    clipAt(clip) { const now = rig.playing; return names.has(clip) ? { on: now?.clip === clip, time: now?.clip === clip ? now.time : 0 } : undefined; },
    get backwards() { return backward.has(loop("idle")); },
    reach(at) { waiting = { at: at.clone(), left: 0.8 }; },
    settle,
    rest(next) { seat = next; rig.rest(next); }, get drop() { return rig.drop; },
    sync: (state, snap) => rig.liquids.sync(state, snap),
    update(dt, { speed, turnLeft }) {
      walking = speed > (walking ? WALK_OFF : WALK_ON);
      rig.setSpeed(speed, turnLeft);
      // Wer gleich wieder losläuft, greift nicht mehr nach dem alten Ziel
      if (waiting && (waiting.left -= dt) < 0) waiting = undefined;
      if (walking) {
        // Beginnt mit einem Fuß am Boden und dem anderen in der Luft, so löst sich genau einer aus dem Stand
        rig.play("walk", { from: walk!.duration * (rig.swinging === "l" ? 0.75 : 0.25), fresh: true });
      } else if (waiting && speed < REACH_BELOW) { rig.reach(waiting.at); waiting = undefined; }
      else if (!rig.reaching) {
        const { clip, once } = standing();
        rig.play(clip, { once, fade: 0.22 });
      }
      rig.update(dt);
      lag?.note(dt);
    },
  };
  rig.onStep = (foot) => { if (!seat) model.onStep?.(foot); }; // Auch ein Clip mit Schritten macht im Sitzen keine
  rig.onPlant = (...planted) => model.onPlant?.(...planted);
  return model;
}
