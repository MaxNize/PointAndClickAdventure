// Dialogkamera: Schnitt auf den Sprecher, bei der Auswahl auf Lio, am Ende zurück auf die Folgekamera. Stehen die beiden
// nicht auf ihren Plätzen (nach dem Theaterstück sitzt Lio im Parkett) oder fehlt die Ansicht, bleibt die Folgekamera.
// Lios Ansicht dreht sich so weit, dass auch sein Gegenüber im Bild steht (`withPartner`).
// Hat das Gespräch eine eigene Szene (szenen.json), führt sie die Kamera allein. Lios Blick bleibt hier.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { placementOf } from "@engine/core/scene/placement.ts";
import type { Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import type { RoomCamera } from "../../world/schema.ts";
import type { Claim, Desk } from "./desk.ts";
import { inPlace, nodeShotName, PLAYER_SPEAKER, SETTLE_SEC, shotAt, shotName, speakerOf, talksOf, withPartner, type Talk } from "./dialogShots.ts";

export function createDialogCamera({ host, stage, actor }: WorldContext, desk: Desk) {
  const { state } = host.runtime;
  let claim: Claim | undefined, speaker: string | undefined, /** wer zuletzt zu Lio sprach */ other: string | undefined, shown = "", time = 0;

  const talkNow = () => talksOf(stage.active.def, state, host.runtime.content.timings).find((t) => t.dialog === state.dialog?.dialog);
  /** Szene des Gesprächs, gesucht wie in scenes/turns.ts */
  const staged = () => stage.worlds.get(state.room)?.scenes?.[state.dialog!.dialog]?.on === "dialog";
  const release = () => { claim?.release(0); claim = undefined; };
  /** Gesicht einer Figur, auf der Höhe, auf die ihre Ansicht zielt */
  const faceOf = (id: string) => {
    const { frame, world } = stage.active, camera = world.cameras[shotName(state.dialog!.dialog, id)];
    return camera && actor(`figur-${id}`)!.root.position.clone().setY(shotAt(frame, camera, 0).target.y);
  };
  const metres = (at: Vector3): Point => { const [x, y] = stage.active.frame.toPlan(at); return [x * METERS_PER_UNIT, y * METERS_PER_UNIT]; };
  /** Körper einer Figur, die in diesem Gespräch eine eigene Ansicht hat. Wer keine hat, spricht nicht mit (Vorräte im Lager). */
  const bodyOf = (dialog: string, id: string) => (Object.hasOwn(stage.active.world.cameras, shotName(dialog, id)) ? actor(`figur-${id}`)?.root : undefined);
  /** Lios Ansicht samt dem, der zuletzt sprach, sonst dem, der angesprochen ist */
  const answering = (camera: RoomCamera, { dialog, partner }: Talk): RoomCamera => {
    const own = metres(actor(PLAYER)!.root.position);
    for (const id of new Set([other ?? partner, partner])) {
      const body = bodyOf(dialog, id), both = body?.visible ? withPartner(camera, own, metres(body.position)) : undefined;
      if (both) return both;
    }
    return camera;
  };
  const heard = (id: string | undefined) => { if (id !== PLAYER_SPEAKER) other = id; return id; };
  /** Name der Ansicht, die jetzt gelten soll */
  const wanted = (): string | undefined => {
    const { dialog } = state;
    if (!dialog || state.cutscenes.length) return undefined;
    const { def, frame, world } = stage.active, talk = talkNow();
    speaker = heard(speakerOf(state.speech, dialog.options.length > 0, speaker));
    if (!talk || !speaker || !inPlace(frame, actor(PLAYER)!.root.position, talk.stand)) return undefined;
    const others = new Set([talk.partner, speaker].filter((s) => s !== PLAYER_SPEAKER));
    for (const id of others) {
      const place = placementOf(def, id, state), body = actor(`figur-${id}`)?.root;
      if (!place || !body?.visible || !inPlace(frame, body.position, [place.x, place.y])) return undefined;
    }
    const own = nodeShotName(dialog.dialog, dialog.node), name = !dialog.options.length && Object.hasOwn(world.cameras, own) ? own : shotName(dialog.dialog, speaker);
    return Object.hasOwn(world.cameras, name) ? name : undefined;
  };

  return {
    update(dt: number) {
      time += dt;
      const name = wanted();
      if (name === undefined) {
        release();
        shown = "";
        if (!state.dialog) speaker = other = undefined;
        return;
      }
      if (name === shown) return;
      const { frame, world } = stage.active, view = world.cameras[name]!, camera = name === shotName(state.dialog!.dialog, PLAYER_SPEAKER) ? answering(view, talkNow()!) : view, cut = time; // jeder Schnitt zählt für sich: Unter einer Szene läuft sein Bild noch aus
      shown = name;
      // Bei der Auswahl wendet sich Lio wieder dem zu, der angesprochen ist, auch wenn zuletzt ein Dritter sprach.
      if (!state.speech) actor(PLAYER)!.lookAt(faceOf(talkNow()!.partner));
      if (staged()) return release();
      claim ??= desk.claim("dialog", 10);
      claim.cut(() => shotAt(frame, camera, calmMotion() ? SETTLE_SEC : time - cut));
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; speaker = other = undefined; shown = ""; },
  };
}
