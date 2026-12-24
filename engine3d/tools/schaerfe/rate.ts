// Setzt Mustergröße und Bildgröße zusammen: Wie viele Bildpunkte füllt ein Punkt des feinsten Musters?
import { pointAt, type Points } from "./pattern.ts";
import type { Row } from "./rooms.ts";

/**
 * So viele Bildpunkte darf ein Musterpunkt in der Standardansicht füllen. Kanten zeichnet die Bildkette auf einen Bildpunkt
 * genau. Zwischen zwei Rauschpunkten mischt die Grafikeinheit geradlinig, ab etwa anderthalb Bildpunkten sieht man diesen
 * weichen Übergang neben einer scharfen Kante. Darunter fallen Muster und Kante gleich scharf aus.
 */
export const LIMIT = 1.5;
/** Darunter fällt eine Fläche im Bild nicht auf (Anteil am Bild, 0,3 % sind rund 80 × 80 Bildpunkte). */
export const LEAST_SHARE = 0.003;
/**
 * So freigegeben oder im Bild 1:1 neben den Nachbarn geprüft: nur Hinweis. Große Flächen (Putz, Stein, Fliese,
 * Samt, Dielen, Holz) gehören nicht hierher, die müssen fein sein.
 */
export const ACCEPTED: Readonly<Record<string, string>> = {
  "nietenstahl-wand": "Blechwände, im Bild geprüft",
  nietenstahl: "Walzstreifen lesen sich aus der Ferne wie Holz, deshalb blenden sie früh aus",
  gusseisen: "Gusshaut ist nah zu sehen, aus der Ferne eine ruhige Fläche mit scharfen Kanten",
  messing: "blankes Metall ist glatt, die Schärfe kommt aus Kanten und Glanz",
  kupfer: "wie Messing, die Flecken sind Patina",
  "stahl-blank": "wie Messing, der Schliff ist nur nah zu sehen",
  gold: "Blattgold ist glatt, dazu nur schmale Rahmen und Leisten",
  gummi: "glatte dunkle Matten",
  pappe: "gemalte Farbflächen, weiche Pinselzüge sind gewollt",
  papier: "glattes Papier, Flecken sind Alterung",
  tafel: "gewischte Kreide ist weich",
};

export type Rated = Row & { /** Meter je Musterpunkt in der Standardansicht, 0 = keine Zeichnung */ point: number; /** Bildpunkte je Musterpunkt */ standardPx: number; nearPx: number; verdict: "fein" | "grob" | "hinweis" | "klein" };

export function rate(rows: readonly Row[], points: Points): { rated: Rated[]; unknown: string[] } {
  const rated: Rated[] = [], unknown = new Set<string>();
  for (const row of rows) {
    const known = points[row.material];
    if (!known && row.texel === undefined) { unknown.add(row.material); continue; }
    const px = (density: number) => (!density ? 0 : row.texel !== undefined ? row.texel * density : pointAt(known!, 1000 / density)), standardPx = px(row.standard.density), point = row.standard.density ? standardPx / row.standard.density : 0, small = row.standard.share < LEAST_SHARE;
    rated.push({ ...row, point, standardPx, nearPx: px(row.near.density), verdict: small ? "klein" : standardPx <= LIMIT ? "fein" : ACCEPTED[row.material] ? "hinweis" : "grob" });
  }
  return { rated: rated.sort((a, b) => a.room.localeCompare(b.room) || b.standardPx - a.standardPx), unknown: [...unknown] };
}

const mm = (v: number) => (!v ? "keiner" : `${(v * 1000).toLocaleString("de", { maximumFractionDigits: 1 })} mm`), px = (v: number) => v.toLocaleString("de", { maximumFractionDigits: 1 });
export const describe = (r: Rated): string => `${r.room}: ${r.material} an ${r.asset} (${px(r.area)} m²): Ein Musterpunkt (${mm(r.point)}) füllt in der Standardansicht ${px(r.standardPx)} Bildpunkte${r.near.camera ? `, in „${r.near.camera}“ ${px(r.nearPx)}` : ""}`;
export const line = (r: Rated): string => [r.room.padEnd(13), r.material.padEnd(17), r.asset.padEnd(21), `${px(r.area)} m²`.padStart(9), `${px(r.standard.share * 100)} %`.padStart(7), mm(r.point).padStart(8), px(r.standardPx).padStart(6), px(r.nearPx).padStart(6), ` ${r.verdict}`].join(" ");

/** Je Raum und Material das Asset, an dem es am gröbsten wirkt. Mehr Zeilen liest niemand. */
export function worst(rated: readonly Rated[], verdict: Rated["verdict"] = "grob"): Rated[] {
  const seen = new Map<string, Rated>();
  for (const r of rated) if (r.verdict === verdict && r.standardPx > (seen.get(`${r.room} ${r.material}`)?.standardPx ?? 0)) seen.set(`${r.room} ${r.material}`, r);
  return [...seen.values()];
}
