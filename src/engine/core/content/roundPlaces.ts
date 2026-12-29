// Plätze der Schrittrunde (FA-E-71, FA-E-72, Asset-Vertrag: Schrittrunde). Der Autor schreibt je Figur nur ihren Ausgangsplatz. Für jeden
// Punkt der Runde hängt das Laden hinten einen Platz an, der mit dem Flag dieses Punkts gilt. So stehen Klickziel, Sprecher und Zeichnung
// nach jedem Schritt und nach dem Laden richtig, ohne von der Runde zu wissen.
import type { CharacterPlacement, Condition, Room } from "../schema/index.ts";
import type { Round } from "../schema/round.ts";
import { figuresOf, roundAtFlag, spotsOf } from "../state/rounds.ts";
import type { ContentIndex } from "./load.ts";

/** Beide Bedingungen zusammen */
const both = (own: Condition | undefined, more: Condition): Condition => (own ? { all: [own, more] } : more);

/** Der Ausgangsplatz gilt, solange die Figur an keinem Punkt steht, den die Runde kennt. */
const atHome = (def: Round, placed: CharacterPlacement): CharacterPlacement =>
  ({ ...placed, visibleIf: both(placed.visibleIf, { not: { any: spotsOf(def).map(({ id }): Condition => ({ flag: roundAtFlag(def.id, placed.character, id) })) } }) });

function atSpots(def: Round, placed: CharacterPlacement): CharacterPlacement[] {
  const { rest: _, ...standing } = placed;
  return spotsOf(def).map(({ id, x, y, facing, walkTo }) => ({
    ...standing, x, y, facing, walkTo: walkTo ?? { x: placed.walkTo.x + x - placed.x, y: placed.walkTo.y + y - placed.y },
    visibleIf: both(placed.visibleIf, { flag: roundAtFlag(def.id, placed.character, id) }),
  }));
}

/** Neuer Raum. Geschriebene Einträge behalten ihre Nummer. */
function withPlaces(room: Room, written: number, def: Round): Room {
  const all = room.characters ?? [], figures = figuresOf(def), isMine = ({ character }: CharacterPlacement, i: number) => i < written && figures.includes(character);
  return { ...room, characters: [...all.map((p, i) => (isMine(p, i) ? atHome(def, p) : p)), ...all.filter(isMine).flatMap((p) => atSpots(def, p))] };
}

/** Ergänzt die Räume um die Plätze ihrer Runden. `written` behält den Raum, wie er in der Datei steht. */
export function addRoundPlaces({ rooms, rounds }: Pick<ContentIndex, "rooms" | "rounds">): void {
  for (const { def } of rounds.values()) {
    const entry = rooms.get(def.room);
    if (!entry || spotsOf(def).length === 0) continue;
    const written = entry.written ?? entry.def;
    rooms.set(def.room, { ...entry, def: withPlaces(entry.def, written.characters?.length ?? 0, def), written });
  }
}
