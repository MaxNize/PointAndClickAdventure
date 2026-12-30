// Liste der Haltungen (`assets-src/schatten/haltungen.json`) und die SVG-Dateien der Umrisse daneben.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { strict } from "../../src/world/strict.ts";
import { ROOT } from "../lib/alias.mjs";

export const SHADOWS = path.join(ROOT, "assets-src/schatten");
/** Zeichen im Pfad, mehr nimmt ein Schattenbild nicht an. */
export const LONGEST = 6000;

const number = z.number(), triple = z.tuple([number, number, number]);
const hand = strict({ /** Handgelenk in Metern, die Figur steht bei 0 und blickt nach +z */ at: triple, /** Richtung der Finger */ fingers: triple, /** Wohin die Handfläche zeigt */ palm: triple, /** Wohin der Ellbogen zeigt */ elbow: triple });
const shape = strict({
  /** Kennung der Figur wie in `assets-src/` */
  figure: z.string().regex(/^[a-z0-9-]+$/),
  /** Grad um die Senkrechte: 0 von vorn, 90 genau nach rechts, -90 nach links */
  turn: number,
  /** Clip und Anteil seiner Länge, ohne Angabe der Anfang von `idle` */
  clip: z.string().optional(), at: number.min(0).max(1).optional(),
  /** Hüfte um so viele Meter verschieben, die Füße bleiben stehen */
  hips: triple.optional(),
  /** Gelenke zusätzlich drehen, Grad um x, y und z */
  joints: z.record(z.string(), triple).optional(),
  hands: strict({ l: hand.optional(), r: hand.optional() }).optional(),
});
const list = strict({ schemaVersion: z.literal(1), shapes: z.record(z.string().regex(/^[a-z0-9-]+$/), shape) });
export type Shape = z.infer<typeof shape>;
export type Hand = z.infer<typeof hand>;

export const readShapes = (file: string): Record<string, Shape> => list.parse(JSON.parse(fs.readFileSync(file, "utf8"))).shapes;

const NUMBER = "-?\\d+(?:\\.\\d+)?", PAIR = `${NUMBER} ${NUMBER}`, PATH = new RegExp(`^(?:M${PAIR}(?:L${PAIR}|C${PAIR} ${PAIR} ${PAIR})+Z)+$`);

/** Was an einem Pfad nicht passt, sonst nichts. */
export function pathFault(d: string): string | undefined {
  if (!PATH.test(d)) return "andere Befehle als M, L, C und Z oder andere Schreibweise";
  if (d.length > LONGEST) return `${d.length} Zeichen, erlaubt sind ${LONGEST}`;
  return undefined;
}

/** Der Pfad zeigt nach oben wie im Schattenbild, die Datei dreht ihn nur für die Ansicht um. */
export const svgOf = (d: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.75 -1.05 1.5 1.1"><path transform="scale(1 -1)" fill-rule="evenodd" d="${d}"/></svg>\n`;

export function pathIn(svg: string, name = "Umriss"): string {
  const found = [...svg.matchAll(/ d="([^"]*)"/g)];
  if (found.length !== 1) throw new Error(`${name}: genau ein Pfad erwartet, gefunden ${found.length}`);
  return found[0][1];
}

/** Alle Umrisse des Ordners, Name zu Pfad. */
export const readShadows = (folder = SHADOWS): Map<string, string> => new Map(fs.readdirSync(folder).filter((f) => f.endsWith(".svg")).sort().map((f) => [f.slice(0, -4), pathIn(fs.readFileSync(path.join(folder, f), "utf8"), f)]));
