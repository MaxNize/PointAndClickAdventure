// Werkzeug „Werte“ des Testraums (FA-DEV-22): `height` und `speed` einer Figur und `duration` ihrer Animationen ohne
// Speichern ändern. Die Einstellung `w.werte` im Setup hält absolute Werte je Figur, der `derive`-Schritt rechnet sie in
// den abgeleiteten Inhalt ein. Absolute Werte statt Änderungen: Doppelt angewendet ergibt dasselbe. Reine Funktionen,
// ohne DOM, in Node testbar.
import { z } from "zod";
import type { CharacterEntry, ContentIndex } from "../../../../../../core/content/load.ts";
import { id, positive } from "../../../../../../core/schema/common.ts";
import type { Animation } from "../../../../../../core/schema/index.ts";
import type { DeriveStep } from "../../../../buehne/derive.ts";
import type { TestraumSetup } from "../../../../setup/setup.ts";

export const TOOL_ID = "werte";

/** Felder aus character.json, die das Werkzeug ändert. */
export const FIELDS = ["height", "speed"] as const;
export type Field = (typeof FIELDS)[number];

export type Override = { height?: number; speed?: number; duration?: Record<string, number> };
/** Einstellung `w.werte`: Figur-ID → geänderte Werte. Zahlen wie im Schema (`positive`, endlich). */
export type WerteSetting = Record<string, Override>;

/**
 * Obergrenzen gegen Tippfehler, das Schema selbst kennt keine: `height` höchstens doppelte Raumhöhe (2 × 1080),
 * `speed` höchstens 5000 Einheiten/s (quer durch den Raum in unter 0,4 s), `duration` höchstens 60 s.
 */
export const LIMITS = { height: 2160, speed: 5000, duration: 60 } as const;

const overrideSchema = z.strictObject({
  height: positive.max(LIMITS.height).optional(),
  speed: positive.max(LIMITS.speed).optional(),
  duration: z.record(id, positive.max(LIMITS.duration)).optional(),
});
const settingSchema = z.record(id, overrideSchema);

/** Eigener Schlüssel eines Objekts aus der Einstellung oder dem Inhalt, nie einer aus dem Prototyp (z. B. `constructor`). */
export const own = <T>(record: Readonly<Record<string, T>> | undefined, key: string): T | undefined =>
  record && Object.hasOwn(record, key) ? record[key] : undefined;

/** true, wenn irgendwo im JSON ein Schlüssel `__proto__` steht. Zod überginge ihn still. */
function hasProtoKey(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  return Object.hasOwn(value, "__proto__") || Object.values(value).some(hasProtoKey);
}

const DECIMAL = /^(?:\d+(?:\.\d*)?|\.\d+)$/;

/** Eingabe aus einem Textfeld als Wert: nur Dezimalzahl (auch mit Komma), größer 0, höchstens `max`, sonst `undefined`. */
export function parseInput(text: string, max: number): number | undefined {
  const trimmed = text.trim().replace(",", ".");
  const value = DECIMAL.test(trimmed) ? Number(trimmed) : Number.NaN;
  return positive.max(max).safeParse(value).success ? value : undefined;
}

/** Einstellung prüfen: ohne Einstellung leer, `ok: false` bei falscher Form, Werten außerhalb der Grenzen oder `__proto__`. */
export function parseSetting(raw: unknown): { ok: true; setting: WerteSetting } | { ok: false } {
  if (raw === undefined) return { ok: true, setting: {} };
  const r = hasProtoKey(raw) ? undefined : settingSchema.safeParse(raw);
  return r?.success ? { ok: true, setting: r.data as WerteSetting } : { ok: false };
}

/**
 * Einstellung gegen den Inhalt prüfen: falsche Form → keine Einstellung mehr. Dauern von Animationen, die eine
 * vorhandene Figur nicht hat (auch `constructor`), fallen weg. `problem` nennt, was zu melden ist (`testraum.werte-invalid`).
 */
export function cleanSetting(raw: unknown, characters: ContentIndex["characters"]): { setting?: WerteSetting; problem?: string } {
  const parsed = parseSetting(raw);
  if (!parsed.ok) return { problem: "Form ungültig (Figur → height, speed, duration je Animation, Dezimalzahlen in den Grenzen)" };
  const unknown = Object.entries(parsed.setting).flatMap(([character, o]) => {
    const entry = characters.get(character);
    return entry ? Object.keys(o.duration ?? {}).filter((n) => !own(entry.animations, n)).map((n) => [character, n] as const) : [];
  });
  if (unknown.length === 0) return { setting: parsed.setting };
  let setting: WerteSetting | undefined = parsed.setting;
  for (const [character, name] of unknown) {
    const { [name]: _, ...duration } = overrideOf(setting ?? {}, character).duration ?? {};
    setting = withOverride(setting ?? {}, character, { ...overrideOf(setting ?? {}, character), duration });
  }
  return { setting, problem: `unbekannte Animation ${unknown.map(([c, n]) => `„${n}“ bei ${c}`).join(", ")}` };
}

/** Werte einer Figur in der Einstellung, leer ohne. */
export const overrideOf = (setting: WerteSetting, character: string): Override => own(setting, character) ?? {};

/** Einstellung aus dem Setup, bei falscher Form leer (das Panel meldet sie). */
export function settingOf(setup: TestraumSetup): WerteSetting {
  const r = parseSetting(setup.tools[TOOL_ID]);
  return r.ok ? r.setting : {};
}

/**
 * Kleinste erlaubte `duration` einer Animation: ihr spätester letzter Keyframe. Kürzer meldet der Validator
 * `animation.keyframes-invalid` (core/content/animationChecks.ts `keyframeErrors`).
 */
export function minDuration(animation: Animation): number {
  const views = Object.values(animation.views).flatMap((v) => v?.tracks ?? []);
  return Math.max(0, ...views.map((t) => t.keyframes.at(-1)!.t));
}

/** `duration` für eine vorhandene Animation, nicht kürzer als ihr letzter Keyframe. */
export function durationAllowed(entry: CharacterEntry, name: string, duration: number): boolean {
  const animation = own(entry.animations, name);
  return animation !== undefined && duration >= minDuration(animation);
}

/** Figur mit eingerechneten Werten. Unbekannte Animationen und zu kurze Dauern fallen weg, ohne animations.json bleibt es bei height/speed. */
export function applyOverride(entry: CharacterEntry, o: Override): CharacterEntry {
  const def = { ...entry.def, ...(o.height !== undefined && { height: o.height }), ...(o.speed !== undefined && { speed: o.speed }) };
  const durations = Object.entries(o.duration ?? {}).filter(([name, d]) => durationAllowed(entry, name, d));
  if (!entry.animations || durations.length === 0) return { ...entry, def };
  const animations = { ...entry.animations };
  for (const [name, duration] of durations) animations[name] = { ...animations[name]!, duration };
  return { ...entry, def, animations };
}

/** Figuren mit eingerechneten Werten. Ohne Wert für eine vorhandene Figur dieselbe Map. */
export function applySetting(characters: ContentIndex["characters"], setting: WerteSetting): ContentIndex["characters"] {
  const touched = Object.keys(setting).filter((key) => characters.has(key));
  if (touched.length === 0) return characters;
  const next = new Map(characters);
  for (const key of touched) next.set(key, applyOverride(characters.get(key)!, overrideOf(setting, key)));
  return next;
}

/**
 * `derive`-Schritt: rechnet `w.werte` ein. Bei gleichen Figuren und gleicher Einstellung kommt dieselbe Map zurück
 * (memoisiert), ohne Einstellung der Inhalt selbst. Sonst baute jedes `update` die Bühne neu.
 */
export function createDerive(): DeriveStep {
  let last: { characters: ContentIndex["characters"]; key: string; result: ContentIndex["characters"] } | undefined;
  return (content, setup) => {
    const setting = settingOf(setup);
    const key = JSON.stringify(setting);
    if (last?.characters !== content.characters || last.key !== key)
      last = { characters: content.characters, key, result: applySetting(content.characters, setting) };
    return last.result === content.characters ? content : { ...content, characters: last.result };
  };
}

const compact = (o: Override): Override | undefined => {
  const { duration, ...rest } = o;
  const next: Override = { ...rest, ...(duration && Object.keys(duration).length > 0 && { duration }) };
  return Object.keys(next).length > 0 ? next : undefined;
};

/** Ersetzt die Werte einer Figur. Leere Objekte fallen weg, `undefined` heißt: keine Einstellung mehr. */
export function withOverride(setting: WerteSetting, character: string, o: Override | undefined): WerteSetting | undefined {
  const { [character]: _, ...rest } = setting;
  const next = o && compact(o);
  const result = next ? { ...rest, [character]: next } : rest;
  return Object.keys(result).length > 0 ? result : undefined;
}

/** Setzt `height` oder `speed` (`undefined` setzt zurück). Gleich dem Original: zurückgesetzt. */
export function setField(setting: WerteSetting, entry: CharacterEntry, character: string, field: Field, value: number | undefined) {
  const { [field]: _, ...rest } = overrideOf(setting, character);
  return withOverride(setting, character, value === undefined || value === entry.def[field] ? rest : { ...rest, [field]: value });
}

/** Setzt `duration` einer Animation (`undefined` setzt zurück). Gleich dem Original: zurückgesetzt. */
export function setDuration(setting: WerteSetting, entry: CharacterEntry, character: string, name: string, value: number | undefined) {
  const o = overrideOf(setting, character);
  const { [name]: _, ...durations } = o.duration ?? {};
  const same = value === undefined || value === own(entry.animations, name)?.duration;
  return withOverride(setting, character, { ...o, duration: same ? durations : { ...durations, [name]: value } });
}

/**
 * Entfernt Werte, die schon im Inhalt stehen, z. B. nachdem der Hot Reload die gespeicherte Datei gebracht hat. Gleich
 * bleibt die Einstellung als dieselbe Referenz, sonst die neue (`undefined`: keine mehr).
 */
export function pruneSaved(setting: WerteSetting, characters: ContentIndex["characters"]): WerteSetting | undefined {
  let next: WerteSetting | undefined = setting;
  for (const [character, o] of Object.entries(setting)) {
    const entry = characters.get(character);
    const kept = entry && unsaved(o, entry);
    if (kept && countValues(kept) !== countValues(o)) next = withOverride(next ?? {}, character, kept);
  }
  return next;
}

/** Werte, die vom Inhalt abweichen, nur erlaubte Dauern von Animationen, die es gibt. Das schreibt „Speichern“. */
export function unsaved(o: Override, entry: CharacterEntry): Override {
  const fields = FIELDS.filter((f) => o[f] !== undefined && o[f] !== entry.def[f]).map((f) => [f, o[f]]);
  const duration = Object.entries(o.duration ?? {}).filter(([name, d]) => durationAllowed(entry, name, d) && d !== own(entry.animations, name)!.duration);
  return { ...Object.fromEntries(fields), duration: Object.fromEntries(duration) };
}

/** Anzahl der geänderten Werte einer Figur. */
export const countValues = (o: Override | undefined): number =>
  FIELDS.filter((f) => o?.[f] !== undefined).length + Object.keys(o?.duration ?? {}).length;
