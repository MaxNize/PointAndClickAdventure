// Laden von Kapitel 2: seine Karte, dazu vorerst die Bilder von Kapitel 1. Name nach docs/creative/story/game/kapitel.md.
import type { Occasion } from "../hauptspiel/loading/occasion.ts";
import { CHAPTER_1 } from "../kapitel1/loading.ts";

export const CHAPTER_2: Occasion = { ...CHAPTER_1, chapter: { name: "CITRINITAS", below: "Goldene Statuen" } };
