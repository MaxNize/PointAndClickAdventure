// Was nur zur Demo „Das Kabinett der Kunststücke“ gehört. Einziger Zugang: `@game` (tools/lib/games.mjs).
import { createUnfold } from "../features/director/unfold/index.ts";
import type { GameExtras } from "../world/gameExtras.ts";
import withoutGuest from "../../spielfigur3d/lio-ohne-gast.json" with { type: "json" };
import vita from "../../spielfigur3d/vita.json" with { type: "json" };
import { FACES } from "./faces.ts";
import { playerFiles } from "./variants.ts";

const extras: GameExtras = {
  players: { faces: FACES, files: (all, ready) => playerFiles(all, { vita, withoutGuest }, ready("vita")) },
  tagline: "Fünf Räume, vier Siegel, ein Feuerwerk",
  opening: createUnfold,
};
export default extras;
