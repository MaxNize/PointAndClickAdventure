// Bildstimmungen, Verwandlungen und Stoffe zum Auflösen, die im ganzen Spiel gelten: Dateien in world3d/effekte. Räume
// nennen sie beim Namen, neue brauchen keinen Code. Alle Werte mit Beispiel: docs/effekte.md.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { dissolveFile, type DissolveStuff } from "./dissolveSchema.ts";
import { fromZod, type Issue } from "./issues.ts";
import { PALETTE_FILE } from "./palettes.ts";
import { share } from "./schema.ts";
import { strict } from "./strict.ts";

/** Grenzen des Schwankens: mehr wird unangenehm. Grad, Grad, Anteil, Sekunden. */
export const SWAY_MAX = { roll: 1.2, drift: 0.6, zoom: 0.02, sec: [4, 12] } as const;
/** Diese Stimmung gibt es immer: Das Bild bleibt, wie es ist. */
export const PLAIN = "neutral";

const mood = strict({
  /** Belichtung als Faktor */
  exposure: positive.max(4).optional(),
  /** Farbton über allem, in den Schatten, in den Lichtern. Es zählen nur Ton und Sättigung, Weiß lässt alles, wie es ist. */
  tint: color.optional(), shadows: color.optional(), lights: color.optional(),
  /** Um das mittlere Grau. 1 lässt alles, darüber werden Schatten tiefer und Lichter heller. */
  contrast: z.number().min(0.5).max(2).optional(),
  /** 1 lässt alles, 0 ist grau */
  saturation: z.number().min(0).max(2).optional(),
  /** Dieser Farbton verblasst nicht mit. `width`: so weit darf er abweichen, in Grad. */
  keep: strict({ color, width: z.number().min(5).max(90) }).optional(),
  /** Die Kamera wiegt sich: Rollen und Drift in Grad, Bildwinkel als Anteil, Umlauf in Sekunden. Aus bei „Bewegung verringern“. */
  sway: strict({
    roll: z.number().min(0).max(SWAY_MAX.roll), drift: z.number().min(0).max(SWAY_MAX.drift), zoom: z.number().min(0).max(SWAY_MAX.zoom),
    sec: z.number().min(SWAY_MAX.sec[0]).max(SWAY_MAX.sec[1]),
  }).optional(),
});
const rule = strict({ mood: id, when: condition, share: share.optional(), ms: z.number().min(0), offMs: z.number().min(0).optional() });
const moodFile = strict({
  schemaVersion: z.literal(1),
  moods: z.record(id, mood).refine((m) => !(PLAIN in m) && !("aus" in m), `„${PLAIN}“ und „aus“ sind vergeben`),
  /** Gelten in jedem Raum, der Reihe nach, z. B. je Kapitel oder als Warnung */
  rules: z.array(rule).optional(),
});

/** Stoff einer Verwandlung, benutzt in materials/change.ts */
const look = strict({
  color, dark: color, rough: share, metal: share, grain: strict({ scale: positive, strength: share }),
  /** So viel vom alten Relief bleibt */
  keep: share,
  /** Glühende Kante, `width` in Metern */
  edge: strict({ color, strength: z.number().min(0), width: positive }),
  /** So weit franst die Kante aus (m) */
  ragged: z.number().min(0),
});
const lookFile = strict({ schemaVersion: z.literal(1), looks: z.record(id, look) });

export type Mood = z.infer<typeof mood>;
export type MoodRule = z.infer<typeof rule>;
export type ChangeLook = z.infer<typeof look>;
export type Effects = { moods: ReadonlyMap<string, Mood>; rules: readonly MoodRule[]; looks: ReadonlyMap<string, ChangeLook>; dissolves: ReadonlyMap<string, DissolveStuff> };

export const MOOD_FILE = "world3d/effekte/stimmungen.json";
const FILES = { moods: MOOD_FILE, looks: "world3d/effekte/verwandlungen.json", dissolves: "world3d/effekte/aufloesungen.json" };
/** Alles, was in dem Ordner liegen darf. Die Farbwelten liest palettes.ts. */
const KNOWN = [...Object.values(FILES), PALETTE_FILE];

const looksOf = <T>(file: { looks: Record<string, T> } | undefined): Map<string, T> => new Map(Object.entries(file?.looks ?? {}));

/** `files` wie bei `composeRooms`. Fehlt eine Datei, gibt es davon nichts. */
export function composeEffects(files: Readonly<Record<string, unknown>>): { effects: Effects; issues: Issue[] } {
  const issues: Issue[] = [];
  const read = <T>(file: string, schema: z.ZodType<T>): T | undefined => {
    if (files[file] === undefined) return undefined;
    const parsed = schema.safeParse(files[file]);
    if (!parsed.success) issues.push(...parsed.error.issues.map((i) => fromZod(i, files[file], file)));
    return parsed.data;
  };
  for (const file of Object.keys(files)) if (file.startsWith("world3d/effekte/") && !KNOWN.includes(file))
    issues.push({ level: "error", code: "effects.file-unknown", file, message: `Hier gibt es nur ${KNOWN.map((f) => f.split("/").at(-1)).join(", ")}` });
  const own = read(FILES.moods, moodFile), moods = new Map<string, Mood>([[PLAIN, {}], ...Object.entries(own?.moods ?? {})]), rules = own?.rules ?? [];
  rules.forEach((r, i) => { if (!moods.has(r.mood)) issues.push(unknownMood(FILES.moods, `rules[${i}].mood`, r.mood, moods.keys())); });
  return { effects: { moods, rules, looks: looksOf(read(FILES.looks, lookFile)), dissolves: looksOf(read(FILES.dissolves, dissolveFile)) }, issues };
}

export const unknownMood = (file: string, path: string, name: string, known: Iterable<string>): Issue =>
  ({ level: "error", code: "mood.unknown", file, path, message: `Die Stimmung „${name}“ gibt es nicht. Es gibt: ${[...known].join(", ")}` });
