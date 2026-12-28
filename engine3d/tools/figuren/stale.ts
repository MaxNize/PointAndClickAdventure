// Vergleicht eine übernommene Figur mit dem, was der Import aus `quelle/` und anpassung.json ableiten würde. Für den Prüfschritt
// `figuren`, deshalb billig: Er liest nur die Clips der Quelle, baut keine GLB und misst nichts.
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { CHANGES_FILE, knownFiles, readChanges, readDelivery, type Files } from "../../assets-src/kit/import/delivery.ts";
import { fail, readFigure } from "../../assets-src/kit/import/read.ts";
import { fineOf } from "../../assets-src/kit/figur/limits.ts";
import { animationsOf, characterOf } from "./derive.ts";
import { fineIndexStale, readIf } from "./indexFile.ts";
import { specFile } from "./specFile.ts";

type Json = Record<string, unknown>;
const isJson = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const shown = (value: unknown) => (value === undefined ? "nichts" : JSON.stringify(value));

/** Jede Angabe, die in `now` anders ist als in `next`, etwa `winken.loop false statt true`. */
export function differences(now: unknown, next: unknown, place = ""): string[] {
  if (isDeepStrictEqual(now, next)) return [];
  if (!isJson(now) || !isJson(next)) return [`${place} ${shown(now)} statt ${shown(next)}`.trim()];
  return [...new Set([...Object.keys(next), ...Object.keys(now)])].flatMap((key) => differences(now[key], next[key], place ? `${place}.${key}` : key));
}

/** Kerndaten in `inhalt/`, wie der Import sie schreibt. */
export const contentOf = (from: Parameters<typeof characterOf>[0]): Record<string, Json> => ({ "character.json": characterOf(from), "animations.json": animationsOf(from) });

export const readSource = (id: string, dir: string): Files => Object.fromEntries(knownFiles(id).flatMap((name) => { const bytes = readIf(path.join(dir, name)); return bytes ? [[name, bytes]] : []; }));

function parsed(file: string): unknown {
  const bytes = readIf(file);
  try { return bytes && JSON.parse(bytes.toString()); } catch (e) { return fail("figure.source-invalid", `${path.basename(file)}: ${(e as Error).message}`); }
}

async function compare(root: string, id: string, reach: string | undefined): Promise<string[]> {
  const own = `assets-src/${id}`, dir = path.join(root, own), delivery = readDelivery(id, readSource(id, path.join(dir, "quelle"))), changes = readChanges(readIf(path.join(dir, CHANGES_FILE)));
  const wanted = contentOf({ delivery, changes, source: await readFigure(delivery.glb) }), again = `npm run figur -- ${own}`;
  const content = Object.entries(wanted).flatMap(([name, next]) => {
    const off = differences(parsed(path.join(dir, "inhalt", name)), next);
    return off.length ? [`figure.import-stale: ${own}/inhalt/${name}: ${off.join(", ")}. Die Datei schreibt der Import, Abweichungen gehören in ${own}/${CHANGES_FILE}. Danach: ${again}`] : [];
  });
  const hand = changes.reach && changes.reach !== reach ? [`figure.import-stale: ${specFile(root, id)}: reach ${shown(reach)} statt ${shown(changes.reach)} aus ${CHANGES_FILE}. Nachziehen: ${again}`] : [];
  const fine = delivery.fine && fineIndexStale(root, id) ? [`figure.import-stale: assets-src/${fineOf(id)}/index.ts fehlt oder bindet nicht dasselbe ein wie ${own}/index.ts. Nachziehen: ${again}`] : [];
  return [...content, ...hand, ...fine];
}

/** Meldungen für den Prüfschritt. `reach`: Greifhand aus den Angaben. Eine unlesbare Quelle ist auch eine Meldung, kein Abbruch. */
export const staleImport = (root: string, id: string, reach?: string): Promise<string[]> => compare(root, id, reach).catch((e: Error) => [e.message]);
