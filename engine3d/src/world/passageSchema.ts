// Schema für Räume ohne Tür dazwischen und ohne Dach darüber: `passages` und `frame.open` in base.json.
import { z } from "zod";
import { id, point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

/** Wechsel in einen Raum ohne Tür. `ms` ist die ganze Dauer der Blende: halb nach Schwarz, halb wieder auf. */
const passage = strict({ how: z.enum(["blende", "schnitt"]), ms: positive.optional() })
  .refine((p) => (p.how === "blende") === (p.ms !== undefined), "„blende“ braucht „ms“, „schnitt“ hat keine Dauer");
/** Der Schlüssel ist der Zielraum. Verweise und Lücken prüft passageChecks.ts. */
export const passages = z.record(id, passage).default({});
export type Passage = z.infer<typeof passage>;

/** Offener Raum: keine Decke, und nur die Wände, die hier stehen. Jede liegt auf einer Kante von `outline` (openIssues.ts). */
export const open = strict({ walls: z.array(strict({ from: point, to: point })) });
