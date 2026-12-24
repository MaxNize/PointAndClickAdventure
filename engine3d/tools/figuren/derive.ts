// Begleitdaten einer Figur aus ihrer Lieferung: Angaben für die Laufzeit (world3d/figuren) und für den Kern.
import { isDeepStrictEqual } from "node:util";
import type { Changes, Delivery } from "../../assets-src/kit/import/delivery.ts";
import type { Imported } from "../../assets-src/kit/import/figure.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { loadFigure, widthAtRest } from "../check/figure.ts";

type Json = Record<string, unknown>;
/** Eine Einheit des Kerns in Metern. */
const UNIT = 0.005;
/** Diese Clips laufen in Schleife, alle anderen einmal. */
const LOOPS: readonly string[] = ["idle", "walk", "talk"];

/** Breite mit etwas Luft. Die gelieferte Angabe gilt für die Bindehaltung, wir messen im Stand mit seinen Bewegungen. */
const widthOf = async (glb: Uint8Array) => Math.ceil((widthAtRest(await loadFigure(glb)) + 0.002) * 100) / 100;

/** world3d/figuren/<id>.json, wie die Lieferung sie vorgibt. */
export const figureOf = async ({ glb, figure, profile }: Delivery, { reach }: Changes): Promise<Json> => ({ ...figure, maxWidth: await widthOf(glb), acquaintance: { soul: profile.leuchtfarbe }, ...(reach ? { reach } : {}) });

/**
 * Legt eine neue Lieferung über die vorhandene Datei. Was dort von Hand geändert ist (anders als die alte Lieferung es vorgab),
 * bleibt, ebenso alles, was die Lieferung nicht kennt, etwa die Flags der Bekanntschaft. `kept` nennt die behaltenen Angaben.
 */
export function mergeFigure(next: Json, now?: Json, before?: Json): { figure: Json; kept: string[] } {
  if (!now) return { figure: next, kept: [] };
  const figure: Json = { ...now }, kept: string[] = [];
  for (const [key, value] of Object.entries(next)) {
    if (key === "acquaintance") figure[key] = { ...(now[key] as Json | undefined), ...(value as Json) };
    else if (now[key] === undefined || !before || isDeepStrictEqual(now[key], before[key])) figure[key] = value;
    else if (!isDeepStrictEqual(now[key], value)) kept.push(key);
  }
  return { figure: figureSchema.parse(figure) && figure, kept };
}

/** animations.json des Kerns: nur Länge und Schleife, beides aus der GLB, die Bewegung ist der Clip der GLB. */
export const animationsOf = ({ source }: Imported): Json => Object.fromEntries(source.clips.map(({ name, duration }) => [name, { loop: LOOPS.includes(name), duration: Math.round(duration * 1000) / 1000, views: {} }]));

/** character.json des Kerns: Größe und Tempo in seiner Einheit, ohne Drehpunkte der 2D-Zeichnung. */
export function characterOf({ source, delivery: { id, figure, profile } }: Imported): Json {
  const walk = source.clips.find((c) => c.name === "walk"), speed = walk ? (walk.userData.stride as number) / walk.duration : 1;
  return { schemaVersion: 1, id, name: profile.name, height: Math.round((figure.height as number) / UNIT), speed: Math.round(speed / UNIT), textColor: profile.leuchtfarbe, pivots: { side: {}, front: {}, back: {} } };
}
