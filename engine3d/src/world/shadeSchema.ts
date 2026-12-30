// Figur im Schatten (FA-E-96): Einträge `shades` in effekte.json. Was zusammenpassen muss, prüft shadeChecks.ts, wie sie aussieht, steht in
// materials/shade.ts. Vertrag mit Beispiel: docs/vertrag/figur-im-schatten.md.
import type { z } from "zod";
import { id } from "@engine/core/schema/common.ts";
import { condition } from "@engine/core/schema/condition.ts";
import { strict } from "./strict.ts";

export const shade = strict({
  /** Figur aus room.json oder `player` */ actor: id,
  /** Solange das gilt, ist sie verborgen */ when: condition,
  /** Gilt das in dem Bild, in dem `when` wegfällt, endet es aus Angst, sonst durch Licht */ fear: condition.optional(),
});
export type ShadeDef = z.infer<typeof shade>;
