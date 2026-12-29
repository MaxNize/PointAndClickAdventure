// Was nur zu Kapitel 3 gehört. Es liegt als Schicht über Kapitel 2, Kapitel 1 und dem Prolog (docs/vertrag/schicht.md), deshalb braucht es in
// deren Räumen auch deren Code. Eigene Ladebilder hat das Kapitel noch nicht, es nimmt die von Kapitel 1.
import specs from "../hauptspiel/blocks.ts";
import { MenuWord } from "../hauptspiel/brand/MenuWord.tsx";
import { createDoorLight } from "../hauptspiel/farewell/doorLight.ts";
import { createLaundry } from "../hauptspiel/farewell/laundry.ts";
import { titleFor } from "../hauptspiel/title/Title.tsx";
import type { GameExtras } from "../world/gameExtras.ts";
import { CHAPTER_3 } from "./loading.ts";

const extras: GameExtras = { Title: titleFor(CHAPTER_3), MenuWord, scenes: [createLaundry], blocks: { specs, create: { tuerlicht: createDoorLight } } };
export default extras;
