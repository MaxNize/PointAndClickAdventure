// content/scales/<waage-id>.json (Asset-Vertrag: Waage, FA-E-67). Aufgelegt und heruntergenommen wird mit den Effekten `putOn`,
// `takeOff` und `clearScale`, der Stand sind Flags, die der Kern selbst setzt (state/scales.ts). Ob der Zielwert erreichbar ist,
// prüft der Validator mit eigenem Code (content/scaleChecks.ts).
import { z } from "zod";
import { id, schemaVersion } from "./common.ts";
import { effectList } from "./effect.ts";

/** Obergrenze: Der Validator rechnet alle Summen aus, die sich legen lassen */
const weight = z.number().int().min(1).max(1000);

export const scale = z.strictObject({
  schemaVersion,
  id,
  /** Bei genau dieser Summe herrscht Gleichstand */
  target: weight,
  /** Was sich auflegen lässt, mit seinem Wert. Jeder Gegenstand liegt höchstens einmal auf der Waage. */
  values: z.record(id, weight).refine((v) => Object.keys(v).length > 0, "mindestens ein Gegenstand"),
  /** Läuft, wenn Gleichstand entsteht */
  balanced: effectList,
  /** Läuft, wenn die Summe über den Zielwert steigt */
  tooMuch: effectList,
});

export type Scale = z.infer<typeof scale>;
