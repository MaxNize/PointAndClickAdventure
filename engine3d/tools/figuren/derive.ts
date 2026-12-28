// Begleitdaten einer Figur aus ihrer Lieferung: Angaben für die Laufzeit und für den Kern.
import { isDeepStrictEqual } from "node:util";
import type { Changes, Delivery } from "../../assets-src/kit/import/delivery.ts";
import type { Imported } from "../../assets-src/kit/import/figure.ts";
import { fail } from "../../assets-src/kit/import/read.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { loadFigure, widthAtRest } from "../check/figure.ts";

type Json = Record<string, unknown>;
/** Was die Kerndaten brauchen: die Clips, die Lieferung und die Änderungen. Netze und Gang braucht es dafür nicht. */
type Origin = Pick<Imported, "delivery" | "changes"> & { source: Pick<Imported["source"], "clips"> };
/** Eine Einheit des Kerns in Metern. */
const UNIT = 0.005;
/** Diese Clips laufen in Schleife, alle anderen einmal. Ausnahmen je Figur: `character.loop` in anpassung.json. */
const LOOPS: readonly string[] = ["idle", "walk", "talk"];

/** Breite mit etwas Luft, für die breitere Fassung. Die gelieferte Angabe gilt für die Bindehaltung, wir messen im Stand mit seinen Bewegungen. */
async function widthOf({ glb, fine }: Pick<Delivery, "glb" | "fine">): Promise<number> {
  const normal = await loadFigure(glb), other = fine && await loadFigure(fine);
  other?.clips.splice(0, Infinity, ...normal.clips); // auch die feine steht in den Bewegungen der normalen
  return Math.ceil((Math.max(widthAtRest(normal), other ? widthAtRest(other) : 0) + 0.002) * 100) / 100;
}

/** Angaben für die Laufzeit (Ort: specFile.ts), wie die Lieferung sie vorgibt. */
export const figureOf = async ({ glb, fine, figure, profile }: Delivery, { reach }: Changes): Promise<Json> => ({ ...figure, maxWidth: await widthOf({ glb, ...(fine ? { fine } : {}) }), acquaintance: { soul: profile.leuchtfarbe }, ...(reach ? { reach } : {}) });

const soulOf = (figure?: Json) => (figure?.acquaintance as Json | undefined)?.soul;

/** Felder, die im Projekt stehen und die neue Lieferung nicht nennt: `struck` strich sie, ohne dass jemand sie geändert hat. `kept` bleiben. */
function withoutNext(next: Json, now: Json, before: Json = {}): { struck: string[]; kept: string[] } {
  const gone = Object.keys(now).filter((key) => next[key] === undefined), struck = gone.filter((key) => before[key] !== undefined && isDeepStrictEqual(now[key], before[key]));
  // `reach` kann auch aus anpassung.json gestrichen sein. Woher es kam, ist nicht mehr zu sehen, also bleibt es, aber nicht still
  return { struck, kept: gone.filter((key) => !struck.includes(key) && (key === "reach" || before[key] !== undefined)) };
}

/**
 * Legt eine neue Lieferung über die vorhandene Datei. Was dort von Hand geändert ist (anders als die alte Lieferung es vorgab),
 * bleibt, ebenso alles, was die Lieferung nicht kennt, etwa die Flags der Bekanntschaft. `kept` nennt die behaltenen Angaben.
 * `forced`: Angaben aus anpassung.json, sie gehen auch der Handarbeit in der vorhandenen Datei vor. `replaced` nennt, was dabei
 * verloren geht: Angaben, die anpassung.json überstimmt, die eine neue Lieferung streicht, oder alle, wenn die alte Quelle fehlt.
 */
export function mergeFigure(next: Json, now?: Json, before?: Json, forced: readonly string[] = []): { figure: Json; kept: string[]; replaced: string[] } {
  if (!now) return { figure: next, kept: [], replaced: [] };
  const figure: Json = { ...now }, kept: string[] = [], replaced: string[] = [];
  /** Von Hand geändert ist, was da ist und nicht aus der alten Lieferung kommt. */
  const pick = (label: string, value: unknown, own: unknown, old: unknown) => {
    if (own === undefined || isDeepStrictEqual(own, value)) return value;
    if (before && isDeepStrictEqual(own, old)) return value;
    const lost = !before || forced.includes(label);
    (lost ? replaced : kept).push(label);
    return lost ? value : own;
  };
  for (const [key, value] of Object.entries(next)) {
    figure[key] = key === "acquaintance" ? { ...(now[key] as Json | undefined), soul: pick("acquaintance.soul", soulOf(next), soulOf(now), soulOf(before)) } : pick(key, value, now[key], before?.[key]);
  }
  const old = withoutNext(next, now, before);
  for (const key of old.struck) delete figure[key];
  kept.push(...old.kept);
  replaced.push(...old.struck.map((key) => `${key} (entfällt)`));
  return { figure: figureSchema.parse(figure) && figure, kept, replaced };
}

/** animations.json des Kerns: nur Länge und Schleife, beides aus der GLB, die Bewegung ist der Clip der GLB. */
export function animationsOf({ source, changes }: Pick<Origin, "source" | "changes">): Json {
  const loop = changes.character?.loop ?? {}, unused = Object.keys(loop).filter((name) => !source.clips.some((c) => c.name === name));
  if (unused.length) fail("figure.override-unused", `anpassung.json nennt unter character.loop ${unused.join(", ")}, diesen Clip gibt es in der Quelle nicht`);
  return Object.fromEntries(source.clips.map(({ name, duration }) => [name, { loop: loop[name] ?? LOOPS.includes(name), duration: Math.round(duration * 1000) / 1000, views: {} }]));
}

/** character.json des Kerns: Größe und Tempo in seiner Einheit, ohne Drehpunkte der 2D-Zeichnung. Name und Textfarbe gehen in anpassung.json vor, ein Ersatzname steht nur dort. */
export function characterOf({ source, changes: { character }, delivery: { id, figure, profile } }: Origin): Json {
  const walk = source.clips.find((c) => c.name === "walk"), speed = walk ? (walk.userData.stride as number) / walk.duration : 1;
  return { schemaVersion: 1, id, name: character?.name ?? profile.name, ...(character?.unknown ? { unknown: character.unknown } : {}), height: Math.round((figure.height as number) / UNIT), speed: Math.round(speed / UNIT), textColor: character?.textColor ?? profile.leuchtfarbe, pivots: { side: {}, front: {}, back: {} } };
}
