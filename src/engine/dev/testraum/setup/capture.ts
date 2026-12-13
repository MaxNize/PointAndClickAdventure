// Posen aus der Laufzeit ins Setup übernehmen (FA-DEV-17, Architektur: Testraum). Vor jeder Strukturänderung
// (`restage`) hält das Setup fest, wo die Spielfigur und bewegte Figuren gerade stehen, damit die neue Laufzeit dort
// weitermacht. Koordinaten werden auf ganze Einheiten gerundet, damit die URL kurz bleibt und verlustfrei ist.
import type { GameState } from "../../../core/runtime/state.ts";
import type { Placement, Pose, TestraumSetup } from "./setup.ts";

/** Schlüssel einer gesetzten Figur in der Laufzeit, wie `sceneActors` im Kern ihn vergibt. */
export const placedKey = (p: Pick<Placement, "kind" | "ref">): string => (p.kind === "character" ? `figur-${p.ref}` : `gegenstand-${p.ref}`);

const poseOf = (p: { x: number; y: number; facing: Pose["facing"] }): Pose => ({ x: Math.round(p.x), y: Math.round(p.y), facing: p.facing });

/** Setup mit den Posen aus `state`: Spielfigur (falls es eine gibt) und gesetzte Figuren, die sich bewegt haben. */
export function captureSetup(setup: TestraumSetup, state: GameState): TestraumSetup {
  const placed = setup.placed.map((p) => {
    const moved = p.kind === "character" ? state.figures.get(placedKey(p)) : undefined;
    return moved ? { ...p, ...poseOf(moved) } : p;
  });
  return setup.player === "" ? { ...setup, placed } : { ...setup, placed, playerAt: poseOf(state.player) };
}

/**
 * Eine gesetzte Figur wird Spielfigur (FA-DEV-18): Sie übernimmt deren Pose, die bisherige Spielfigur steht als gesetzte
 * Figur an ihrer Stelle. Ist `character` nicht gesetzt oder schon die Spielfigur, bleibt das Setup bis auf die
 * übernommenen Posen gleich. Danach steht jede Figur höchstens einmal in `placed`: Ein verstecktes Exemplar der
 * bisherigen Spielfigur (siehe `setPlayer`) weicht dem Eintrag mit ihrer letzten Pose.
 */
export function takeOver(setup: TestraumSetup, character: string, state: GameState): TestraumSetup {
  const captured = captureSetup(setup, state);
  const isCharacter = (ref: string) => (p: Placement) => p.kind === "character" && p.ref === ref;
  const target = captured.placed.find(isCharacter(character));
  if (!target || character === captured.player) return captured;
  const rest = captured.placed.filter((p) => !isCharacter(character)(p) && !isCharacter(captured.player)(p));
  const old = captured.player && captured.playerAt ? [{ kind: "character" as const, ref: captured.player, ...captured.playerAt }] : [];
  const { x, y, facing } = target;
  return { ...captured, player: character, playerAt: { x, y, facing }, placed: [...rest, ...old] };
}
