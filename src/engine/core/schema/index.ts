// Einstieg in die Inhalts-Schemas (NF-V-01). Renderer, Validator und Agenten nutzen dieselben Schemas.
import type { z } from "zod";
import { animations, character } from "./character.ts";
import { board } from "./board.ts";
import { book } from "./book.ts";
import { clockDef } from "./clock.ts";
import { counter } from "./counter.ts";
import { cutscene, dialog } from "./dialog.ts";
import { epilog } from "./epilog.ts";
import { game } from "./game.ts";
import { item } from "./item.ts";
import { prop } from "./prop.ts";
import { recipe } from "./recipe.ts";
import { room } from "./room.ts";
import { round } from "./round.ts";
import { scale } from "./scale.ts";
import { timing } from "./timing.ts";

export const contentSchemas = { game, room, character, animations, dialog, cutscene, item, prop, recipe, counter, scale, book, clock: clockDef, board, round, epilog, timing } as const;

export type ContentKind = keyof typeof contentSchemas;
export type ContentOf<K extends ContentKind> = z.infer<(typeof contentSchemas)[K]>;

/** Fehler mit stabilem Code `<bereich>.<grund>` (Asset-Vertrag: Fehlercodes). */
export type ContentError = { code: string; file: string; message: string };

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: ContentError[] };

const pathOf = (path: readonly PropertyKey[]) => (path.length ? path.map(String).join(".") : "(Datei)");

/** Prüft eine Inhaltsdatei gegen ihr Schema. Jede Abweichung wird ein Fehler `content.schema` mit Feldpfad. */
export function parseContent<K extends ContentKind>(kind: K, data: unknown, file: string): ParseResult<ContentOf<K>> {
  const result = contentSchemas[kind].safeParse(data);
  if (result.success) return { ok: true, value: result.data as ContentOf<K> };
  const errors = result.error.issues.map((issue) => ({
    code: "content.schema",
    file,
    message: `${pathOf(issue.path)}: ${describe(issue)}`,
  }));
  return { ok: false, errors };
}

// Zod meldet bei falschen Schlüsseln nur „Invalid key in record“. Der eigentliche Grund steckt im inneren Fehler.
function describe(issue: z.core.$ZodIssue): string {
  if (issue.code === "invalid_key" && issue.issues[0]) return `ungültiger Schlüssel: ${issue.issues[0].message}`;
  return issue.message;
}

export type { Board, PlanBoard, SolveBoard } from "./board.ts";
export type { Book } from "./book.ts";
export type { Animation, Animations, Character } from "./character.ts";
export type { ClockDef } from "./clock.ts";
export type { Facing, Keyframe, Point, Position } from "./common.ts";
export type { Condition } from "./condition.ts";
export type { Counter } from "./counter.ts";
export type { Cutscene, Dialog, DialogNode } from "./dialog.ts";
export type { Effect, IfEffect } from "./effect.ts";
export { EFFECT_TYPES } from "./effect.ts";
export type { Epilog, Shade } from "./epilog.ts";
export type { Game } from "./game.ts";
export type { Item, ItemType } from "./item.ts";
export { ITEM_TYPES } from "./item.ts";
export type { Prop } from "./prop.ts";
export type { Recipe } from "./recipe.ts";
export type { CharacterPlacement, Hotspot, ItemPlacement, PropPlacement, Room, RoomAnimation } from "./room.ts";
export type { Round } from "./round.ts";
export type { Scale } from "./scale.ts";
export type { BeatTiming, CallTiming, HeatTiming, Timing } from "./timing.ts";
