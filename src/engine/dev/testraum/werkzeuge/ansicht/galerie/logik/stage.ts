// „Auf die Bühne“ aus der Asset-Galerie (FA-DEV-23): eine Figur wird Spielfigur und blickt in die Ansicht der Kachel,
// ein Raum wird Bühne, ein Gegenstand mit world.svg wird neben die Spielfigur gesetzt. Zugleich schließt sich die
// Galerie, im selben Setup, damit kein zweiter Schritt sie wieder öffnet. Reine Funktionen, in Node testbar.
import type { View } from "../../../../../../core/scene/view.ts";
import type { Facing } from "../../../../../../core/schema/index.ts";
import { place, setPlayer, setStage, type SetupChange, type TestraumSetup } from "../../../../setup/setup.ts";
import { changeSettings } from "./filter.ts";
import type { Tile } from "./tiles.ts";

const FACING: Readonly<Record<View, Facing>> = { side: "right", front: "front", back: "back" };
/** Abstand eines gesetzten Gegenstands rechts neben der Spielfigur, die Ableitung holt ihn in die begehbare Fläche. */
export const ITEM_OFFSET = 200;
/** Platz ohne Spielfigur: Spawn `start` des Studios. */
const FALLBACK = { x: 960, y: 860 };

function toPlayer(id: string, view: View | undefined): SetupChange {
  return (s) => {
    const next = setPlayer(id)(s);
    return next.playerAt && view ? { ...next, playerAt: { ...next.playerAt, facing: FACING[view] } } : next;
  };
}

function toStage(tile: Tile): SetupChange | undefined {
  if (tile.kind === "character-view") return toPlayer(tile.id, tile.view);
  if (tile.kind === "room") return setStage({ kind: "room", id: tile.id });
  if (tile.kind !== "world") return undefined;
  return (s: TestraumSetup) => {
    const at = s.playerAt ?? FALLBACK;
    return place({ kind: "item", ref: tile.id, x: at.x + ITEM_OFFSET, y: at.y, facing: "front" })(s);
  };
}

/** Änderung für `restage`, `undefined` für Kacheln ohne Weg auf die Bühne (Icons). */
export function stageChange(tile: Tile): SetupChange | undefined {
  const change = toStage(tile);
  const close = changeSettings({ open: false });
  return change && ((s) => close(change(s)));
}
