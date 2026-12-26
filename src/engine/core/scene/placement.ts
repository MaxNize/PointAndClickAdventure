// Plätze der Figuren (FA-E-49, Asset-Vertrag: Raum). `room.characters` darf eine Figur mehrfach nennen, es gilt der erste
// Eintrag, dessen `visibleIf` erfüllt ist. Alle, die den Platz einer Figur brauchen, fragen hier: Interaktionsziel,
// Sprecher, Effekte, Szenenaufbau und die 3D-Fassung. So stehen sie nie an verschiedenen Einträgen.
import type { CharacterPlacement, Room } from "../schema/index.ts";
import { isVisible, type WorldState } from "../state/conditions.ts";

type Placed = Pick<Room, "characters">;

/** Eintrag, der für die Figur gerade gilt. `undefined`: Sie steht nicht im Raum, oder kein Eintrag ist sichtbar. */
export const placementOf = (room: Placed, character: string, state: WorldState): CharacterPlacement | undefined =>
  room.characters?.find((p) => p.character === character && isVisible(p.visibleIf, state));

/** Wie `placementOf`. Ist kein Eintrag sichtbar, der erste: Auch wer gerade nicht zu sehen ist, hat einen Platz. */
export const homeOf = (room: Placed, character: string, state: WorldState): CharacterPlacement | undefined =>
  placementOf(room, character, state) ?? room.characters?.find((p) => p.character === character);

type Spot = { readonly x: number; readonly y: number };
type Poses = ReadonlyMap<string, Spot & { readonly path: readonly unknown[] }>;
/** Spielstand samt den Figuren mit eigener Pose, wie `GameState.figures`. Sie gelten nur in dem Raum, in dem gespielt wird. */
type Moving = WorldState & ({ readonly figures?: undefined } | { readonly room: string; readonly figures: Poses });

/** Steht diese Pose genau auf dem Platz? */
export const isAt = (pose: Spot, placed: Spot): boolean => pose.x === placed.x && pose.y === placed.y;

/**
 * Ruheplatz, auf dem die Figur gerade sitzt (FA-E-51): `rest` ihres gültigen Eintrags. `undefined`: Sie steht, sie ist nicht
 * zu sehen, sie läuft noch, oder ihre eigene Pose (`walkTo`) liegt woanders. Eine Pose nur aus `face` ändert daran nichts.
 * In jedem anderen Raum als `state.room` zählt keine Pose, dort sitzt sie, wie der Platz es sagt.
 */
export function restOf(room: Pick<Room, "id" | "characters">, character: string, state: Moving): string | undefined {
  const placed = placementOf(room, character, state), pose = state.figures && state.room === room.id ? state.figures.get(`figur-${character}`) : undefined;
  return pose && placed && (pose.path.length > 0 || !isAt(pose, placed)) ? undefined : placed?.rest;
}

/** Jede Figur des Raums einmal, in der Reihenfolge ihres ersten Eintrags */
export const castOf = (room: Placed): string[] => [...new Set((room.characters ?? []).map((p) => p.character))];

/** Der gültige Eintrag je sichtbarer Figur, höchstens einer je Figur, in der Reihenfolge der Datei */
export const placementsOf = (room: Placed, state: WorldState): CharacterPlacement[] =>
  (room.characters ?? []).filter((p) => p === placementOf(room, p.character, state));
