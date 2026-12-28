// Was nur zum Hauptspiel gehört. Einziger Zugang: `@game` (tools/lib/games.mjs). Abschied und Ankunft stehen in world3d/<raum>/szenen.json.
import type { GameExtras } from "../world/gameExtras.ts";
import specs from "./blocks.ts";
import { createComes } from "./farewell/comes.ts";
import { createDoorLight } from "./farewell/doorLight.ts";
import { createLaundry } from "./farewell/laundry.ts";
import { MenuWord } from "./brand/MenuWord.tsx";
import { createForecourt } from "./forecourt/index.ts";
import { START } from "./loading/start.ts";
import { createOpening } from "./opening/index.ts";
import { createTableCamera } from "./pruefung/tableCamera.ts";
import { createFarewellSound } from "./sound/farewell.ts";
import { titleFor } from "./title/Title.tsx";

const extras: GameExtras = { Title: titleFor(START), MenuWord, opening: createOpening, scenes: [createForecourt, createComes, createLaundry, createTableCamera, createFarewellSound], blocks: { specs, create: { tuerlicht: createDoorLight } } };
export default extras;
