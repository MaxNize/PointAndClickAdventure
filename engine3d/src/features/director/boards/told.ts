// Text für Vorleser am Brett im Raum (FA-E-62). Er nennt, was man auch sieht, und nie, ob es stimmt.
import type { Board } from "@engine/core/schema/index.ts";
import type { Layout } from "./layout.ts";
import type { Hand } from "./motion.ts";

/** Was Vorleser über das gewählte Stück hören: dasselbe, was man sieht */
export function toldOf({ def, layout }: { def: Board; layout: Layout }, { held, focus }: Hand): string {
  const id = held ?? focus;
  if (id === undefined) return "";
  const at = layout.numberOf(id), turned = Math.round((layout.angleOf(id) * 180) / Math.PI) % 360;
  return [def.pieces[id]!.text, held ? "in der Hand" : at ? `Platz ${at}` : "liegt lose", turned ? `um ${turned}° gedreht` : ""].filter(Boolean).join(", ");
}
