import type { TimingView } from "../../../world/timingSchema.ts";
import { createKettle } from "./kettle/index.ts";
import type { CreateLook } from "./look.ts";

/** Alle Aussehen, die ein Raum unter `look` nennen kann */
export const LOOKS: Readonly<Record<TimingView["look"], CreateLook>> = { kettle: createKettle };
