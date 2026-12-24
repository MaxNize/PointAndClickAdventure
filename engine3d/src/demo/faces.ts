// Bildnisse der Demo auf dem Titel, die Köpfe kommen aus den gezeichneten Figuren.
import lio from "../../content3d/characters/lio/character.svg?raw";
import vita from "../../content3d/characters/vita/character.svg?raw";
import type { PlayerFace } from "../world/gameExtras.ts";
import { PLAYERS, type PlayerId } from "./variants.ts";

/** Bei beiden ist der Kopf im Ausschnitt gleich groß. */
const WHO: Record<PlayerId, Omit<PlayerFace, "id">> = {
  lio: { name: "Lio", role: "Volontär", svg: lio, view: "view-front", box: "70 30 260 300" },
  vita: { name: "Vita", role: "Alchemistin", svg: vita, view: "view-front", box: "92 40 216 249" },
};
export const FACES: readonly PlayerFace[] = PLAYERS.map((id) => ({ id, ...WHO[id] }));
