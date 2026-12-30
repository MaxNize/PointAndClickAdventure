// Was alle Arten von Zeitspielen gemeinsam haben (Asset-Vertrag: Zeitspiel). Die Arten stehen in timing.ts und timingHeat.ts.
import { z } from "zod";
import { id, schemaVersion } from "./common.ts";
import { effectList } from "./effect.ts";

const MOST_MS = 60_000;
export const count = z.number().int().min(1).max(9);
export const ms = z.number().int().min(0).max(MOST_MS);

/** Listen einer Runde */
export const roundLists = {
  /** Vor dem ersten Versuch, beim Brauen vor jedem. Danach: nach dem Erfolg, nach jedem Überkochen */
  before: effectList.optional(),
  solved: effectList.optional(),
  boiled: effectList.optional(),
};

export const timingBase = {
  schemaVersion,
  id,
  /** Beim so vielten Fehler kocht es über */
  foam: count,
  /** Was nach dem Überkochen neu beginnt, ohne Angabe die Runde */
  restart: z.enum(["round", "all"]).optional(),
  /** Nach jedem Überkochen, vor der Liste der Runde */
  boiled: effectList,
  /** Am Ende, wenn das Spiel schon zu ist */
  solved: effectList,
};
