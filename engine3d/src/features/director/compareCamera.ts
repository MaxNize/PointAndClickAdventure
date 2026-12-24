// Kamera zum Vergleich mit der Zeichnung (features/compare): Offen steht sie auf der Standardansicht, denn dafür ist die
// Zeichnung gemacht. Rang über allem, weil der Vergleich nur aufgeht, wenn niemand sonst die Kamera braucht. Aus dem Gemälde schneidet sie hin
// und zurück, denn dazwischen liegt die Wand.
import type { WorldContext } from "../../world/context.ts";
import { annexAt } from "../../world/roomShape.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { glide, type Claim, type Desk } from "./desk.ts";

const SEC = 0.6;

export function createCompareCamera({ host, settings, stage }: Pick<WorldContext, "host" | "settings" | "stage">, desk: Desk) {
  let claim: Claim | undefined, behind = false;
  return {
    update() {
      const open = settings.values.compare > 0;
      if (open && !claim) {
        const { player } = host.runtime.state, to = standardGoal(stage.active.frame, stage.active.view);
        behind = desk.owner === "gemaelde" || annexAt(stage.active.world.annex, [player.x, player.y]) !== undefined;
        claim = desk.claim("vergleich", 40, { still: true });
        if (behind) claim.cut(to); else claim.move({ to, sec: SEC, ease: glide });
      } else if (!open && claim) {
        claim.release(behind ? 0 : SEC);
        claim = undefined;
      }
    },
    reset() { claim = undefined; },
  };
}
