// Was nur zu Kapitel 1 gehört. Es liegt als Schicht über dem Prolog (docs/vertrag/schicht.md), deshalb braucht es in dessen Räumen auch
// dessen Code: die Wäsche vor dem Zimmer und das Licht an der Zimmertür. Der Titel ist derselbe, mit den Räumen und der Karte des Kapitels. Eröffnung und Vorplatz bleiben im Hauptspiel.
import specs from "../hauptspiel/blocks.ts";
import { MenuWord } from "../hauptspiel/brand/MenuWord.tsx";
import { createDoorLight } from "../hauptspiel/farewell/doorLight.ts";
import { createLaundry } from "../hauptspiel/farewell/laundry.ts";
import { titleFor } from "../hauptspiel/title/Title.tsx";
import type { GameExtras } from "../world/gameExtras.ts";
import { CHAPTER_1 } from "./loading.ts";

const extras: GameExtras = { Title: titleFor(CHAPTER_1), MenuWord, scenes: [createLaundry], blocks: { specs, create: { tuerlicht: createDoorLight } } };
export default extras;
