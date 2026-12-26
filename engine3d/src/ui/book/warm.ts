// Bereitet das Buch vor der Kamera vor, bevor es jemand braucht: laden, Licht rechnen, übersetzen, einmal klein zeichnen. Jeder Schritt
// kann das Bild kurz anhalten, deshalb wartet jeder auf einen ruhigen Augenblick (items/calm.ts) und bekommt ein eigenes Bild.
import type { Game } from "../../app/startGame.ts";
import { loadGlb } from "../../world/assets.ts";
import { createCalm } from "../items/calm.ts";
import { studioOf } from "../items/studio.ts";
import { titleGate } from "../title/gate.ts";
import { OPEN } from "./motion.ts";
import { BOOK_ASSET } from "./origin.ts";
import { createBookScene, type BookScene, type createPicture } from "./scene.ts";

/** Wartet auf das nächste ruhige Bild. Ist schon ein Rezept frei, kann das Buch jeden Augenblick aufgehen, dann zählt nur noch die Türfahrt. */
export function calmTurns({ ctx, transit, warmup }: Game): () => Promise<void> {
  const { runtime } = ctx.host, wanted = () => [...runtime.content.recipes.values()].some(({ def }) => runtime.state.flags.has(def.unlockedBy));
  const calm = createCalm({ phase: () => titleGate.view.phase, wanted, moving: () => transit.active });
  return async () => { do await new Promise(requestAnimationFrame); while (!calm() || !(wanted() || warmup.calm)); };
}
export async function warmBook(game: Game, picture: ReturnType<typeof createPicture>, turn: () => Promise<void>): Promise<BookScene> {
  await studioOf(game).ready;
  const asset = await loadGlb(`/${BOOK_ASSET}.glb`);
  await turn();
  const scene = createBookScene(game.ctx.renderer, asset, picture);
  scene.body.update(OPEN, true);
  await turn();
  await scene.compile();
  // Das Probebild übersetzt auch die Programme des Schattens und legt Papier und Netze auf die Grafikkarte.
  await turn();
  scene.probe();
  scene.rest();
  return scene;
}
