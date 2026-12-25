// Was nur zum Hauptspiel gehört. Einziger Zugang: `@game` (tools/lib/games.mjs).
import type { GameExtras } from "../world/gameExtras.ts";
import { createForecourt } from "./forecourt/index.ts";
import { createArrival } from "./farewell/arrival.ts";
import { createFarewell } from "./farewell/index.ts";
import { createOpening } from "./opening/index.ts";
import { Title } from "./title/Title.tsx";

const extras: GameExtras = { Title, opening: createOpening, scenes: [createForecourt, createFarewell, createArrival] };
export default extras;
