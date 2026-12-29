// Womit layer.ts und seine Nachbarn Einträge zweier Ebenen verknüpfen: davor das Grundspiel, ab `since` die Schicht. Dazu die Fehler dabei.
import type { z } from "zod";
import type { Condition, ContentError, Effect } from "@engine/core/schema/index.ts";
import { fromZod } from "./issues.ts";

export const fail = (code: string, file: string, message: string): ContentError => ({ code, file, message });
export const invalid = (code: string, file: string, error: z.ZodError, root: unknown) => error.issues.map((i) => { const { path, message } = fromZod(i, root, file); return fail(code, file, `${path || "(Datei)"}: ${message}`); });

/** `useItem`: was ein Klickziel ohne Eintrag für den Gegenstand sagt, `defaults.useItem` der Schicht */
export type Ctx = { since: Condition; before: Condition; file: string; errors: ContentError[]; useItem?: Effect[] | undefined };

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const both = (a: Condition, b: Condition | undefined): Condition => (b === undefined ? a : { all: [a, b] });
export const only = <T extends { visibleIf?: Condition | undefined }>(when: Condition, entry: T): T => ({ ...entry, visibleIf: both(when, entry.visibleIf) });

/** Vor dem Kapitel `old`, danach `now` */
export const either = ({ since, before }: Pick<Ctx, "since" | "before">, now: Condition, old: Condition | undefined): Condition => ({ any: [both(since, now), both(before, old)] });
export const swap = ({ since }: Ctx, now: Effect[], old: Effect[] | undefined): Effect[] => [{ type: "if", cond: since, then: now, ...(old && { else: old }) }];

/** Meldet, was die Schicht nicht ändern darf, und gibt den Rest zurück. */
export function withoutShape({ file, errors }: Ctx, json: Record<string, unknown>, shape: readonly string[], at = ""): Record<string, unknown> {
  for (const key of shape) if (key in json) errors.push(fail("layer.shape-fixed", file, `${at}${key}: kommt vom Grundspiel, die Schicht ändert es nicht. Lass das Feld weg`));
  return Object.fromEntries(Object.entries(json).filter(([key]) => !shape.includes(key)));
}
