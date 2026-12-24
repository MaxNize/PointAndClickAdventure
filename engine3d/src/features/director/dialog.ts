// Dialogkamera: Schnitt auf den Sprecher, bei der Auswahl auf Lio, am Ende zurück auf die Folgekamera. Stehen die beiden
// nicht auf ihren Plätzen (nach dem Theaterstück sitzt Lio im Parkett) oder fehlt die Ansicht, bleibt die Folgekamera.
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { WorldContext } from "../../world/context.ts";
import type { Claim, Desk } from "./desk.ts";
import { inPlace, nodeShotName, PLAYER_SPEAKER, shotAt, shotName, speakerOf, talksOf } from "./dialogShots.ts";

export function createDialogCamera({ host, stage, actor }: WorldContext, desk: Desk) {
  const { state } = host.runtime;
  let claim: Claim | undefined, speaker: string | undefined, shown = "", since = 0;

  const talkNow = () => talksOf(stage.active.def).find((t) => t.dialog === state.dialog?.dialog);
  /** Gesicht einer Figur, auf der Höhe, auf die ihre Ansicht zielt */
  const faceOf = (id: string) => {
    const { frame, world } = stage.active, camera = world.cameras[shotName(state.dialog!.dialog, id)];
    return camera && actor(`figur-${id}`)!.root.position.clone().setY(shotAt(frame, camera, 0).target.y);
  };
  /** Name der Ansicht, die jetzt gelten soll */
  const wanted = (): string | undefined => {
    const { dialog } = state;
    if (!dialog || state.cutscenes.length) return undefined;
    const { def, frame, world } = stage.active, talk = talkNow();
    speaker = speakerOf(state.speech, dialog.options.length > 0, speaker);
    if (!talk || !speaker || !inPlace(frame, actor(PLAYER)!.root.position, talk.stand)) return undefined;
    const others = new Set([talk.partner, speaker].filter((s) => s !== PLAYER_SPEAKER));
    for (const id of others) {
      const place = def.characters?.find((c) => c.character === id), body = actor(`figur-${id}`)?.root;
      if (!place || !body?.visible || !inPlace(frame, body.position, [place.x, place.y])) return undefined;
    }
    const own = nodeShotName(dialog.dialog, dialog.node), name = !dialog.options.length && Object.hasOwn(world.cameras, own) ? own : shotName(dialog.dialog, speaker);
    return Object.hasOwn(world.cameras, name) ? name : undefined;
  };

  return {
    update(dt: number) {
      since += dt;
      const name = wanted();
      if (name === undefined) {
        claim?.release(0);
        claim = undefined;
        shown = "";
        if (!state.dialog) speaker = undefined;
        return;
      }
      if (name === shown) return;
      const { frame, world } = stage.active, camera = world.cameras[name]!;
      shown = name;
      since = 0;
      // Bei der Auswahl wendet sich Lio wieder dem zu, der angesprochen ist, auch wenn zuletzt ein Dritter sprach.
      if (!state.speech) actor(PLAYER)!.lookAt(faceOf(talkNow()!.partner));
      claim ??= desk.claim("dialog", 10);
      claim.cut(() => shotAt(frame, camera, since));
    },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; speaker = undefined; shown = ""; },
  };
}
