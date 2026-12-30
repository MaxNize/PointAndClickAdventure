// Laden des durchgehenden Spiels: je Kapitel seine Räume und seine Karte, in der Reihenfolge von `CHAINS` (tools/lib/games.mjs).
import type { Occasions } from "../hauptspiel/loading/occasion.ts";
import { START } from "../hauptspiel/loading/start.ts";
import { CHAPTER_1 } from "../kapitel1/loading.ts";
import { CHAPTER_2 } from "../kapitel2/loading.ts";
import { CHAPTER_3 } from "../kapitel3/loading.ts";

export const OCCASIONS: Occasions = [START, CHAPTER_1, CHAPTER_2, CHAPTER_3];
