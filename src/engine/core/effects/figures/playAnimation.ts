// Effekt `playAnimation` (FA-E-20, Asset-Vertrag: Aktionen und Figur). Die Figur spielt eine benannte Animation aus
// animations.json einmal ab, die Liste wartet eine `duration`. Der Kern besitzt die Zeit: Der Blocker zählt die Dauer
// herunter und hält den Namen in `state.animating`, daraus wird der Figurenzustand (`actorActivityChanged`). Abspielen
// ist Sache der Darstellung (render/actorAnimation.ts). Beim Vorspulen endet sie sofort, sie ändert keinen Zustand.
import type { GameState } from "../../runtime/state.ts";
import type { Blocker, EffectHandler } from "../types.ts";
import { resolveFigure } from "./figure.ts";

/** Hält `name` für `actor` in `state.animating`, bis `ms` Spielzeit vergangen sind. */
function playing(state: GameState, actor: string, name: string, ms: number): Blocker {
  let remaining = ms;
  state.animating.set(actor, name);
  return {
    advance(dtMs) {
      remaining -= dtMs;
      if (remaining > 0) return undefined;
      if (state.animating.get(actor) === name) state.animating.delete(actor);
      return -remaining;
    },
  };
}

/** Fehler, die Liste läuft weiter: Figur nicht im Raum (`effect.character-missing`), Animation unbekannt (`effect.animation-unknown`). */
export const playAnimationEffect: EffectHandler<"playAnimation"> = (ctx, effect) => {
  const figure = resolveFigure(ctx.content, ctx.state, effect.character);
  if ("error" in figure) return figure;
  const animation = ctx.content.characters.get(figure.character)?.animations?.[effect.animation];
  if (!animation) {
    const message = `Figur „${figure.character}“ hat keine Animation „${effect.animation}“ in animations.json`;
    return { error: { code: "effect.animation-unknown", message } };
  }
  return { wait: playing(ctx.state, figure.actor, effect.animation, animation.duration * 1000) };
};
