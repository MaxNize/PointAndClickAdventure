// content/clocks/<uhr-id>.json (Asset-Vertrag: Sanduhr, FA-E-65). Sie läuft mit den Effekten `startClock` und `stopClock`, der
// Stand sind Flags, die der Kern selbst setzt (state/clocks.ts). Nicht zu verwechseln mit `Clock` (runtime/clock.ts): Das ist der
// Taktgeber, der dem Kern die Zeit in Bildern liefert.
import { z } from "zod";
import { id, schemaVersion } from "./common.ts";
import { effectList } from "./effect.ts";

export const clockDef = z.strictObject({
  schemaVersion,
  id,
  /** Spielzeit, bis sie abgelaufen ist */
  seconds: z.number().int().min(5).max(3600),
  /** Läuft, wenn sie abgelaufen ist, einmal je Start */
  elapsed: effectList.min(1),
});

export type ClockDef = z.infer<typeof clockDef>;
