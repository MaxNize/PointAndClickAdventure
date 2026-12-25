// Was von einer Figur schon im Projekt steht: ihre Quelle und die Summen aus HERKUNFT.md. Beides kann auseinanderliegen, etwa weil
// ein Lauf mitten im Schreiben abbrach. Dann ist `intact` falsch, und die nächste Übernahme schreibt beides neu.
import path from "node:path";
import { knownFiles, ORIGIN_FILE, readDelivery, sha256, sumsOf, type Changes, type Delivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import { figureOf } from "./derive.ts";
import { readIf } from "./indexFile.ts";
import { readSource } from "./stale.ts";

export type Before = {
  files: Files; /** Fehlt nur, wenn die Dateien nicht zu den Summen passen und sich auch nicht lesen lassen */ delivery?: Delivery;
  /** Text und Summen von HERKUNFT.md: der Stand der letzten Lieferung, die ganz übernommen wurde */ origin?: string; sums: ReadonlyMap<string, string>;
  /** Jede Datei passt zu ihrer Summe, und keine Summe steht ohne Datei da */ intact: boolean;
};

export const sumOf = (files: Files, name: string): string | undefined => files[name] && sha256(files[name]);
const lenient = (id: string, files: Files) => { try { return readDelivery(id, files); } catch { return undefined; } };

export function readBefore(id: string, dir: string): Before | undefined {
  const files = readSource(id, path.join(dir, "quelle"));
  if (!Object.keys(files).length) return undefined;
  const origin = readIf(path.join(dir, "quelle", ORIGIN_FILE))?.toString(), sums = sumsOf(origin ?? ""), intact = knownFiles(id).every((name) => sums.get(name) === sumOf(files, name)), delivery = intact ? readDelivery(id, files) : lenient(id, files);
  return { files, sums, intact, ...(delivery ? { delivery } : {}), ...(origin === undefined ? {} : { origin }) };
}

/**
 * Angaben, die die alte Lieferung vorgab. Was davon abweicht, ist Handarbeit. Lässt sie sich nach einem Abbruch nicht mehr lesen, gilt
 * `next`: Dann bleibt alles Abweichende stehen und wird genannt, statt verloren zu gehen.
 */
export async function figureBefore({ delivery, intact }: Before, changes: Changes, next: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!delivery) return next;
  return intact ? figureOf(delivery, changes) : figureOf(delivery, changes).catch(() => next);
}
