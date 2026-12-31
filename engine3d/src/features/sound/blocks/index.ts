// Verzeichnis aller Klangbausteine und ihre Berechnung. Neue Bausteine kommen in eine der Listen.
import { createRng, peakOf, rmsOf, seedOf } from "../dsp.ts";
import { FADING } from "./ausklang.ts";
import { BREWING } from "./brauen.ts";
import { BOOK } from "./buch.ts";
import { GREAT_HALL } from "./festsaal.ts";
import { FLOORS } from "./floors.ts";
import { CORRIDOR } from "./gang.ts";
import { HALLS } from "./halls.ts";
import { HITS } from "./hits.ts";
import { JOURNEY } from "./journey.ts";
import { CELLAR } from "./kellerlabor.ts";
import { CELLAR_MOOD } from "./keller.ts";
import { KETTLE } from "./kesselspiele.ts";
import { WARD_SOUNDS } from "./krankenfluegel.ts";
import { KEY_TABLE } from "./legetisch.ts";
import { LECTURE } from "./lehrsaal.ts";
import { HALLWAY } from "./lehrgang.ts";
import { LOOPS } from "./loops.ts";
import { STACKS } from "./magazin.ts";
import { FEAST } from "./feast.ts";
import { MUSIC } from "./music.ts";
import { ENDING } from "./prologende.ts";
import { SQUARE } from "./platz.ts";
import { SQUARE_AIR } from "./platzLuft.ts";
import { STUDY } from "./professorenzimmer.ts";
import { EXAM } from "./pruefung.ts";
import { ROOMS } from "./rooms.ts";
import { HOURGLASS } from "./sanduhr.ts";
import { SHOW } from "./show.ts";
import { SULPHUR } from "./schwefel.ts";
import { GATE } from "./tore.ts";
import { ACCIDENT } from "./unfall.ts";
import { SCALES } from "./waage.ts";
import { WEEK2 } from "./woche2.ts";
import type { Block, BlockSet } from "./types.ts";

export type { Block, BlockKind } from "./types.ts";
export const BLOCKS: Readonly<BlockSet> = { ...LOOPS, ...HITS, ...SHOW, ...ROOMS, ...FEAST, ...JOURNEY, ...CORRIDOR, ...EXAM, ...BOOK, ...SQUARE, ...SQUARE_AIR, ...ENDING, ...FLOORS, ...HALLS, ...LECTURE, ...WEEK2, ...STACKS, ...HALLWAY, ...STUDY, ...ACCIDENT, ...GREAT_HALL, ...SCALES, ...SULPHUR, ...HOURGLASS, ...GATE, ...KETTLE, ...BREWING, ...KEY_TABLE, ...FADING, ...WARD_SOUNDS, ...CELLAR, ...CELLAR_MOOD, ...MUSIC };
/** Abtastrate aller Bausteine außer der Musik */
export const RATE = 48000;
const CREST = 7;
export type Clip = { rate: number; channels: Float32Array<ArrayBuffer>[] };

export function blockOf(name: string): Block {
  const block = BLOCKS[name];
  if (!block) throw new Error(`sound.block-missing: Klangbaustein „${name}“ gibt es nicht. Es gibt: ${Object.keys(BLOCKS).sort().join(", ")}`);
  return block;
}
export const isLooping = (block: Block) => block.kind === "loop" || block.kind === "music";

/** Berechnet eine Fassung. Gleicher Name und gleiche Fassung ergeben immer dieselben Zahlen. */
export function renderBlock(name: string, variant = 0): Clip {
  const block = blockOf(name), rate = block.rate ?? RATE, length = Math.round(block.seconds * rate);
  const channels = block.render({ rate, length, variant, rng: createRng(seedOf(`${name}/${variant}`)) }) as Float32Array<ArrayBuffer>[];
  const loop = isLooping(block), scale = block.level / Math.max(1e-9, (loop ? rmsOf : peakOf)(channels));
  // Einzelne Knackser in Schleifen bleiben höchstens CREST (oder `crest` des Bausteins) über dem Mittelwert, weich begrenzt und ohne Naht.
  const cap = (block.crest ?? CREST) * block.level;
  const fade = Math.round(0.012 * rate);
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] = loop ? cap * Math.tanh((c[i]! * scale) / cap) : c[i]! * scale * Math.min(1, (c.length - 1 - i) / fade);
  return { rate, channels };
}
