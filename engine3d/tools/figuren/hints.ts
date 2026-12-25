// Was beim Übernehmen einer Figur auffällt, bevor jemand sie baut: Gang, Greifhand und Dreiecke. Für `npm run figur` und den Figurenraum.
import { limitFor, overLimit, ROLES, type Detail, type Role } from "../../assets-src/kit/figur/limits.ts";
import { fineFile } from "../../assets-src/kit/import/delivery.ts";
import type { Imported } from "../../assets-src/kit/import/figure.ts";
import { MAX_SLIP } from "../check/figureRules.ts";
import type { Adopted } from "./adopt.ts";
import { triangles } from "./changes.ts";

export const cm = (m: number) => (m * 100).toFixed(1).replace(".", ",");

/** Was der Import am Gang korrigiert hat. */
export function gaitDone({ gait }: Pick<Imported, "gait">): string[] {
  if (!gait?.timing) return [];
  const { before, after, change } = gait;
  return [`         Gang: Fuß rutschte ${cm(before.slip)} cm, jetzt ${cm(after.slip)} (Fuß höchstens ${cm(Math.max(change!.shift, change!.lift))} cm verschoben, Gelenke ${change!.turn.toFixed(1)}°)`];
}

const slips = ({ gait }: Pick<Imported, "gait">) => (gait && !gait.timing && gait.after.slip > MAX_SLIP ? [`figure.gait-slip: Fuß rutscht im Gang ${cm(gait.after.slip)} cm, keine Korrektur gelang, der gelieferte Gang bleibt`] : []);

/** Hinweise mit Code. Sie ändern die Ampel nicht. */
export function hintsOf(plan: Imported): string[] {
  const { source, delivery } = plan, busy = !delivery.figure.reach && [...source.parts.values()].some((p) => p.joint.some((j, i) => p.weight[i] > 0 && source.bones[j].name === "prop_r"));
  return [...slips(plan), ...(busy ? ["figure.hand-busy: In der Greifhand steckt eine Requisite"] : [])];
}

/** Dreiecke einer Fassung und wie viele ihre Rolle erlaubt. `over`: Meldung mit Code, wenn es zu viele sind */
export type Count = { detail: Detail; count: number; most: number; role: Role; over?: string };
/** Je Fassung eine Zeile. Die Rolle steht in den Angaben des Projekts, ohne Angabe gilt `neben`. */
export function countsOf({ plan, fine, spec }: Pick<Adopted, "plan" | "fine" | "spec">): Count[] {
  const given = ROLES.find((r) => r === spec.role);
  return [plan, ...(fine ? [fine] : [])].map((version) => {
    const { detail } = version, count = triangles(version), over = overLimit(count, given, detail);
    return { detail, count, most: limitFor(given, detail), role: given ?? "neben", ...(over ? { over } : {}) };
  });
}

/** Nur die normale GLB ist neu. Das ist erlaubt, solange beide zusammenpassen, aber leicht vergessen. Bewusst ohne Code: An der Lieferung ist nichts falsch. */
export function fineOldHint({ id, fineOld }: Pick<Adopted, "id" | "fineOld">): string[] {
  return fineOld ? [`Die normale Fassung ist neu, die feine ist noch dieselbe wie in der letzten Lieferung. Wer mit feinen Figurenmodellen spielt (Ultra), sieht also weiter die alte Figur. Soll sich auch dort etwas ändern, exportiere ${fineFile(id)} neu und liefere beide zusammen. Sonst ist nichts zu tun`] : [];
}

/** Nur zu wissen: Eine Fassung genügt. Macht nie rot oder gelb und zählt nicht als Warnung. */
export function fineHint({ id, fine, fineOwn, spec }: Pick<Adopted, "id" | "fine" | "fineOwn" | "spec">): string[] {
  const most = limitFor(ROLES.find((r) => r === spec.role), "fein").toLocaleString("de-DE");
  return fine || fineOwn ? [] : [`figure.fine-missing: keine feine Fassung, die normale gilt in beiden Einstellungen. Freiwillig: ${fineFile(id)}, höchstens ${most} Dreiecke`];
}
