// Was nur zu Kapitel 1 gehört. Es liegt als Schicht über dem Prolog (docs/vertrag/schicht.md), deshalb braucht es in dessen Räumen auch
// dessen Code: die Wäsche vor dem Zimmer und das Licht an der Zimmertür. Titel, Eröffnung und Vorplatz bleiben im Hauptspiel.
import specs from "../hauptspiel/blocks.ts";
import { createDoorLight } from "../hauptspiel/farewell/doorLight.ts";
import { createLaundry } from "../hauptspiel/farewell/laundry.ts";
import type { GameExtras } from "../world/gameExtras.ts";

const extras: GameExtras = { scenes: [createLaundry], blocks: { specs, create: { tuerlicht: createDoorLight } } };
export default extras;
