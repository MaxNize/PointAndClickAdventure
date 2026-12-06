// Effekt `face` (FA-E-20, Asset-Vertrag: Aktionen). Setzt die Blickrichtung einer Figur sofort und meldet sie als
// `actorMoved`. Ohne `character` die Spielfigur, deren Blickrichtung im Spielstand steht.
import type { EffectHandler } from "../types.ts";
import { reportPose, resolveFigure } from "./figure.ts";

/** Fehler: Figur nicht im Raum (`effect.character-missing`), die Liste läuft weiter. */
export const faceEffect: EffectHandler<"face"> = (ctx, effect) => {
  const figure = resolveFigure(ctx.content, ctx.state, effect.character);
  if ("error" in figure) return figure;
  figure.pose.facing = effect.facing;
  reportPose(ctx.events, figure.actor, figure.pose);
};
