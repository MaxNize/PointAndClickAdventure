// Farbwelten: world3d/effekte/farbwelten.json nennt je Farbwelt die Farbe jeder Rolle und wann welche gilt. Ein Raum sagt mit
// `look.palette`, in welcher Farbwelt seine Lampen geschrieben sind, eine Lampe mit `role`, was sie ist. Umgerechnet wird mit dem
// Verhältnis zweier Farbwelten, in der eigenen bleibt alles, wie es ist. Regeln: docs/vertrag/farbwelten.md. Ohne three.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { fromZod, suggest, type Issue } from "./issues.ts";
import type { Opening } from "./layer.ts";
import { strict } from "./strict.ts";

export const PALETTE_FILE = "world3d/effekte/farbwelten.json";
/** Rollen mit Farbe und Stärke */
const TINTED = ["sonne", "himmel", "nacht", "schatten", "dunst"] as const;
/** Rollen, die nur ihre Stärke ändern, nie ihre Farbe: Feuer und Lampen, Buntglas */
const GAINED = ["lampe", "glas"] as const;
export const ROLES = [...TINTED, ...GAINED] as const;
export type Role = (typeof ROLES)[number];

export type Rgb = readonly [number, number, number];
/**
 * `roles`: Farbe mal Stärke je Kanal, linear. `base`: von ihr kommen die Rollen, die diese Farbwelt nicht selbst nennt. `edge`: Saum an
 * Kanten (`kante`), eine feste Farbe und kein Faktor. Fehlt er, gilt die Vorgabe aus materials/surface.ts.
 * `plaster`: Damit wird die Farbe des Materials `putz` malgenommen (`putz`). Fehlt es, bleibt der Putz, wie er ist.
 */
export type Palette = { base?: string; roles: Readonly<Record<Role, Rgb>>; edge?: Rgb; plaster?: Rgb };

const tint = z.tuple([color, positive]).optional(), gain = positive.optional();
const palette = strict({ base: id.optional(), sonne: tint, himmel: tint, nacht: tint, schatten: tint, dunst: tint, lampe: gain, glas: gain, kante: tint, putz: tint });
const rule = strict({ palette: id, when: condition.optional() });
const paletteFile = strict({ schemaVersion: z.literal(1), palettes: z.record(id, palette), rules: z.array(rule) });

type Written = z.infer<typeof palette>;
export type PaletteRule = z.infer<typeof rule>;
/** `opening`: Beginnt eine Schicht allein, gilt schon vor ihrem Start die Farbwelt danach. */
export type Palettes = { palettes: ReadonlyMap<string, Palette>; rules: readonly PaletteRule[]; opening?: Opening | undefined };

/** sRGB → linear, je Kanal 0 bis 1 */
export const linearOf = (hex: string): Rgb => [1, 3, 5].map((at) => {
  const v = parseInt(hex.slice(at, at + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}) as unknown as Rgb;

const NOTHING: Rgb = [1, 1, 1];
function lightOf(value: Written[Role]): Rgb {
  if (value === undefined) return NOTHING;
  if (typeof value === "number") return [value, value, value];
  const [r, g, b] = linearOf(value[0]);
  return [r * value[1], g * value[1], b * value[1]];
}

export const unknownPalette = (file: string, path: string | undefined, name: string, known: Iterable<string>): Issue =>
  ({ level: "error", code: "palette.unknown", file, ...(path !== undefined && { path }), message: `Die Farbwelt „${name}“ gibt es nicht. ${suggest(name, known)}` });

/** So viel Licht gibt `putz` ungetönt zurück, je Kanal, linear, im Mittel (gemessen, tools/licht/albedo.json) */
export const PLASTER: Rgb = [0.2921, 0.1179, 0.0941];
/** Mehr gibt auch frischer Kalk nicht zurück. Darüber brennen helle Stellen aus, und das Korn des Putzes geht verloren. */
const BRIGHTEST = 0.8;
function plasterIssues(name: string, { putz }: Written): Issue[] {
  if (!putz) return [];
  const top = Math.max(...lightOf(putz).map((v, c) => v * PLASTER[c]!));
  return top > BRIGHTEST ? [{ level: "error", code: "palette.plaster-bright", file: PALETTE_FILE, path: `palettes.${name}.putz`, message: `Der Putz gäbe ${Math.round(top * 100)} % des Lichts zurück, erlaubt sind ${BRIGHTEST * 100} %. Nimm eine kleinere Stärke` }] : [];
}

/** Funde an einer Farbwelt: Wen sie als `base` nennt und was ihr fehlt */
function paletteIssues(name: string, all: Readonly<Record<string, Written>>): Issue[] {
  const own = all[name]!, path = `palettes.${name}`, from = own.base === undefined ? undefined : all[own.base];
  if (own.base !== undefined && !from) return [unknownPalette(PALETTE_FILE, `${path}.base`, own.base, Object.keys(all))];
  if (from?.base !== undefined) return [{ level: "error", code: "palette.base-nested", file: PALETTE_FILE, path: `${path}.base`, message: `„${own.base}“ hat selbst eine „base“, erlaubt ist nur eine Stufe` }];
  const missing = ROLES.filter((role) => (own[role] ?? from?.[role]) === undefined);
  return missing.length ? [{ level: "error", code: "palette.role-missing", file: PALETTE_FILE, path, message: `Es fehlt ${missing.map((r) => `„${r}“`).join(", ")}${from ? `, auch in „${own.base}“` : ""}` }] : [];
}

/** `files` wie bei `composeRooms`. Ohne die Datei gibt es keine Farbwelten. Eine fehlerhafte steht mit in der Liste, sonst meldete jeder Verweis auf sie denselben Fehler noch einmal. */
export function composePalettes(files: Readonly<Record<string, unknown>>): Palettes & { issues: Issue[] } {
  const json = files[PALETTE_FILE];
  if (json === undefined) return { palettes: new Map(), rules: [], issues: [] };
  const { data, error } = paletteFile.safeParse(json);
  if (!data) return { palettes: new Map(), rules: [], issues: error.issues.map((i) => fromZod(i, json, PALETTE_FILE)) };
  const all = data.palettes, names = Object.keys(all);
  const resolved = names.map((name): [string, Palette] => {
    const own = all[name]!, from = own.base === undefined ? undefined : all[own.base], edge = own.kante ?? from?.kante, plaster = own.putz ?? from?.putz;
    return [name, { ...(own.base !== undefined && { base: own.base }), ...(edge && { edge: lightOf(edge) }), ...(plaster && { plaster: lightOf(plaster) }), roles: Object.fromEntries(ROLES.map((role) => [role, lightOf(own[role] ?? from?.[role])])) as Record<Role, Rgb> }];
  });
  const lost = data.rules.flatMap((r, i) => (Object.hasOwn(all, r.palette) ? [] : [unknownPalette(PALETTE_FILE, `rules[${i}].palette`, r.palette, names)]));
  return { palettes: new Map(resolved), rules: data.rules, issues: [...names.flatMap((name) => [...paletteIssues(name, all), ...plasterIssues(name, all[name]!)]), ...lost] };
}

/** Name der geltenden Farbwelt: die der letzten erfüllten Regel, eine Regel ohne `when` ist immer erfüllt */
export const paletteNow = (rules: readonly PaletteRule[], state: WorldState): string | undefined =>
  rules.findLast((r) => r.when === undefined || evalCondition(r.when, state))?.palette;

/** Dunkelster Kanalwert, durch den geteilt wird, 1 von 255. Was es in der gebackenen Farbe nicht gibt, lässt sich nicht hervorholen. */
const DARKEST = 1 / 255 / 12.92;

/** Damit wird Licht dieser Rolle malgenommen, je Kanal, linear. Wo `now` und `home` gleich sind, genau 1. */
export function factorOf(now: Palette, home: Palette, role: Role): Rgb {
  const to = now.roles[role], from = home.roles[role], one = (c: 0 | 1 | 2) => (to[c] === from[c] ? 1 : to[c] / Math.max(from[c], DARKEST));
  return [one(0), one(1), one(2)];
}

/** Welche von mehreren gemalten Fassungen (`palette:<name>`) zu sehen ist: die der Farbwelt selbst, sonst die ihrer `base`, sonst keine */
export function versionOf(name: string, palettes: Palettes["palettes"], painted: readonly string[]): string | undefined {
  const base = palettes.get(name)?.base;
  if (painted.includes(name)) return name;
  return base !== undefined && painted.includes(base) ? base : undefined;
}
