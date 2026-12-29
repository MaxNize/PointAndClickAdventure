// Platz für die Sprechblase: welche Knöpfe und Köpfe sie frei hält. Die Rechnung selbst steht in project.ts.
import type { Vector3 } from "three";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { castOf } from "@engine/core/scene/placement.ts";
import { playArea } from "../app/playArea.ts";
import type { Actors } from "../world/actorTypes.ts";
import type { WorldContext } from "../world/context.ts";
import type { SpeechScene } from "./bindSpeech3D.ts";
import { BUBBLE, bubblePlace, bubbleScale, clearOf, covered, fewestLines, overHeads, SIGN, widthOver, type Block } from "./project.ts";

/** Knöpfe, Rezeptbuch und Inventar: alles, was beim Spielen fest am oberen Rand steht */
export const BUTTONS = ".toolbar, .help-button, .recipe-book-button, .inventory";
/** Was davon gerade zu sehen ist, in Punkten der Spielfläche */
export function blocksIn(root: Element | null, which = BUTTONS): Block[] {
  return [...(root?.querySelectorAll(which) ?? [])].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => {
    const { left, right, top, bottom } = e.getBoundingClientRect(), a = playArea.toLocal({ x: left, y: top }), b = playArea.toLocal({ x: right, y: bottom });
    return { left: a.x, top: a.y, right: b.x, bottom: b.y };
  });
}

/** Punkte über den Köpfen aller Figuren im aktiven Raum außer `speaker` */
export function headsBeside({ stage }: WorldContext, actors: Pick<Actors, "view" | "headOf">, speaker: string): Vector3[] {
  const keys = [PLAYER, ...castOf(stage.active.def).map((id) => `figur-${id}`)];
  return keys.filter((key) => key !== speaker && actors.view(key)?.root.visible).flatMap((key) => actors.headOf(key) ?? []);
}
/** Ohne `seen` steht die Blase unten in der Mitte und weicht niemandem aus. */
export const headsOf = (scene: SpeechScene, speaker: string, seen: unknown) => (seen ? (scene.headsBeside?.(speaker).map(playArea.toLocal) ?? []) : []);

type Size = { width: number; height: number };
/** Rand ringsum und oberster Platz, dort mit etwas mehr für das Namensschild */
const edges = (view: Size) => { const edge = 14 * bubbleScale(view) + 6; return { edge, roof: edge + SIGN * bubbleScale(view) }; };
/** Lage der Blase über `head`, frei von Köpfen und Knöpfen */
export function freePlace(head: { x: number; y: number }, size: Size, heads: readonly { x: number; y: number }[], blocks: readonly Block[], view: Size): { left: number; top: number } {
  const { edge, roof } = edges(view);
  const at = bubblePlace({ x: head.x - edge, y: head.y - roof }, size, { width: view.width - 2 * edge, height: view.height - edge - roof });
  const above = overHeads({ left: at.left + edge, top: at.top + roof }, size, heads, view);
  return clearOf({ left: above.left, top: Math.max(roof, above.top) }, size, blocks, view);
}
/** Breite, bis zu der die Blase über `head` umbricht. Passt sie dort nicht ins Bild, wird sie breiter statt höher, außer sie verdeckt so mehr von den Köpfen, etwa von dem daneben. `sizeAt` misst sie. */
export function widthFor(sizeAt: (width: number) => Size, head: { x: number; y: number }, heads: readonly { x: number; y: number }[], blocks: readonly Block[], view: Size): number {
  const usual = BUBBLE.maxWidth * bubbleScale(view), most = widthOver(head, sizeAt(usual), edges(view).roof, blocks, view), wide = fewestLines((width) => sizeAt(width).height, usual, most);
  const hides = (width: number) => { const size = sizeAt(width); return covered(freePlace(head, size, heads, blocks, view), size, [head, ...heads], view); };
  return wide > usual && hides(wide) <= hides(usual) ? wide : usual;
}
