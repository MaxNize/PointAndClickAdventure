// Bild eines Zeitspiels im Raum (`timings` in szenen.json, docs/vertrag/zeitspiel.md, FA-E-63, FA-E-64, FA-E-66). Regeln, Zeiten und Texte stehen in
// content/timings/<id>.json, hier nur, wo und womit es zu sehen ist.
import { z } from "zod";
import { id, positive } from "@engine/core/schema/common.ts";
import { cycleKeys } from "./motionSchema.ts";
import { movable } from "./nodeSchema.ts";
import { strict } from "./strict.ts";

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const share = z.number().min(0).max(1);
/** Sekunden für eine Runde um den Kessel. Negativ rührt anders herum. */
const turnSec = z.number().refine((v) => Math.abs(v) >= 0.2, "mindestens 0,2 s je Runde, negativ für anders herum");
/** Mehr als die Hälfte der 100 ms, die der Kern auf einen späten Klick wartet, darf die Verschiebung nicht verbrauchen. */
export const MOST_LAG_MS = 50;

const act = strict({ turnSec, /** Anderer Löffel */ tool: z.enum(["tin"]).optional() });
const pace = strict({ turnSec: positive, /** So lange zieht er an */ startSec: positive, /** So lange dauert ein Tausch */ swapSec: positive });

/** Formen, in denen eine Zutat in den Sud fällt */
export const DROP_FORMS = ["stream", "mushrooms", "dew", "sprig"] as const;
const brew = strict({
  /** Emitter der Flamme und Knoten der Glut, die mit ihr heller wird */
  fires: z.array(id).min(1), embers: z.array(movable).min(1).optional(),
  /** Stärke des Feuers je Flammenstufe, 1 ist wie im Raum */
  sizes: z.array(positive.max(4)).min(2).max(9),
  /** Emitter des Dampfs, er wird mit der Hitze dichter */
  steam: id.optional(),
  /** Ab diesem Anteil von `max` steigt Schaum als Warnung */
  warn: share,
  /** Knoten, die in der nahen Ansicht fehlen */
  unseen: z.array(movable).min(1).optional(),
  /** Zutat → Form, in der sie fällt */
  drops: z.record(id, z.enum(DROP_FORMS)),
});

export const timingView = strict({
  /** Nahe Ansicht aus `cameras`, dazu Bildwinkel am Anfang der Fahrt, ihre Dauer (s) und die Belichtung */
  view: id, wide: positive.max(120), sec: z.number().min(0), exposure: positive.max(4).optional(),
  /** Bild für die Sätze vor der ersten Runde, in Metern des Raums. Es steht hier und nicht in `cameras`, weil es nur gilt, solange dort niemand im Weg steht. */
  talk: strict({ position: vec3, target: vec3, fov: positive.max(120) }).optional(),
  /** So lange braucht das Bild auf den Schirm. Um so viel zählt ein Klick früher. Beim Brauen zählt kein Zeitpunkt. */
  lagMs: z.number().int().min(0).max(MOST_LAG_MS).optional(),
  /** In der nahen Ansicht: Emitter dünner (0 bis 1), Figuren unsichtbar (`player` oder die ID aus `characters`) */
  thin: z.record(id, share).optional(), hide: z.array(id).min(1).optional(),
  /** Phasen, die schweigen, solange das Spiel offen ist */
  quiet: z.array(id).min(1).optional(),
  look: z.enum(["kettle"]),
  /** `paddleMaterial`: Name des Materials, denn das Rührholz hat keinen eigenen Knoten. Ein Werkzeug mit Knoten bekäme ein eigenes Feld daneben. */
  nodes: strict({ skin: movable, streaks: movable, foam: movable, paddleMaterial: z.string().min(1) }),
  /** Im Takt: je Runde die Phase, die der Kern führt, und je Schlag eines Durchgangs seine Blase */
  rounds: z.array(strict({ phase: id, bubbles: z.array(movable).min(1) })).min(1).max(9).optional(),
  /** Bewegung vom Typ `cycle` → Kurve, die statt ihrer eigenen gilt, solange das Spiel offen ist */
  keys: z.record(id, cycleKeys).optional(),
  /** Zuschauen und rufen: wie richtig gerührt wird, und je `act` des Kerns, was dann anders ist */
  stir: pace.optional(), acts: z.record(id, act).optional(),
  /** Brauen: was Hitze, Flamme und Zutaten im Raum bewegen */
  brew: brew.optional(),
}).refine((t) => [t.rounds, t.stir, t.brew].filter(Boolean).length === 1, "braucht genau eins von „rounds“ (im Takt), „stir“ (zuschauen) und „brew“ (brauen)")
  .refine((t) => (t.lagMs === undefined) === (t.brew !== undefined), "„lagMs“ steht bei jedem Zeitspiel außer beim Brauen")
  .refine((t) => (t.stir === undefined) === (t.acts === undefined), "„stir“ und „acts“ gehören zusammen");

export type TimingView = z.infer<typeof timingView>;
export type StirAct = z.infer<typeof act>;
export type BrewView = z.infer<typeof brew>;
export type DropForm = (typeof DROP_FORMS)[number];
export type StirPace = z.infer<typeof pace>;
/** Kurven je Bewegung */
export type LedKeys = NonNullable<TimingView["keys"]>;
