// Was nur zum Hauptspiel gehört. Einziger Zugang: `@game` (tools/lib/games.mjs).
import type { GameExtras } from "../world/gameExtras.ts";
import { createForecourt } from "./forecourt/index.ts";
import { createOpening } from "./opening/index.ts";
import { Title } from "./title/Title.tsx";

const extras: GameExtras = { Title, opening: createOpening, scenes: [createForecourt] };
export default extras;
