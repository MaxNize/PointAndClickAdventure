// Zeichenreihenfolge mit Akteuren (FA-E-02, Engine-Konzept: Zeichenreihenfolge). Zwischen Hotspots und Vordergrund
// liegen Mittelebenen und Akteure, aufsteigend nach Basislinie. Größeres y liegt weiter vorn. Bewegt sich ein Akteur,
// sagt `drawnAfter`, wo er jetzt hingehört, nach derselben Regel (#218).
import type { Room } from "../schema/index.ts";
import type { Actor } from "./actors.ts";
import { BACKGROUND, FOREGROUND, HOTSPOTS } from "./layers.ts";

export type DrawEntry = { layer: string } | { actor: Actor };

/**
 * @param layerOrder Ebenen aus roomLayerOrder
 * @returns Hintergrund, Hotspots, Mittelebenen und Akteure nach Basislinie, Vordergrund. Bei gleicher Basislinie
 *   liegt die Ebene hinter dem Akteur, Akteure behalten ihre Reihenfolge.
 */
export function drawOrder(layerOrder: readonly string[], room: Room, actors: readonly Actor[]): DrawEntry[] {
  const baselines = room.layers ?? {};
  const fixed = new Set([BACKGROUND, HOTSPOTS, FOREGROUND]);
  const middle = [
    ...layerOrder.filter((id) => !fixed.has(id)).map((id) => ({ y: baselines[id]?.baseline ?? 0, rank: 0, e: { layer: id } })),
    ...actors.map((a) => ({ y: a.baseline, rank: 1, e: { actor: a } })),
  ]
    .sort((a, b) => a.y - b.y || a.rank - b.rank)
    .map((m) => m.e);
  const head = [BACKGROUND, HOTSPOTS].filter((id) => layerOrder.includes(id)).map((id) => ({ layer: id }));
  const tail = layerOrder.includes(FOREGROUND) ? [{ layer: FOREGROUND }] : [];
  return [...head, ...middle, ...tail];
}

/**
 * Stelle eines Akteurs nach einer Bewegung (FA-E-02): alle Einträge, die in der Zeichenreihenfolge mit den aktuellen
 * Basislinien nach dem Akteur `key` kommen, in dieser Reihenfolge. Die Reihenfolge kommt aus `drawOrder`, gleiche
 * Basislinien entscheiden also genauso wie beim Raumaufbau.
 * @param actors alle Akteure des Raums in der Reihenfolge wie beim Aufbau, mit aktueller Basislinie
 * @returns leer, wenn nach dem Akteur nichts mehr kommt oder es ihn in `actors` nicht gibt
 */
export function drawnAfter(
  layerOrder: readonly string[],
  room: Room,
  actors: readonly Actor[],
  key: string,
): DrawEntry[] {
  const order = drawOrder(layerOrder, room, actors);
  const at = order.findIndex((e) => "actor" in e && e.actor.key === key);
  return at < 0 ? [] : order.slice(at + 1);
}
