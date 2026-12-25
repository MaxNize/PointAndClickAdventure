// Türen am Ende einer Szene (FA-E-41): Danach ist jede Tür zu. Endet ihre Kurve offen, spränge sie sichtbar zu.
import type { Room3D } from "../../../world/schema.ts";
import { curveAt, type PlayOf, type Scene } from "../../../world/sceneSchema.ts";
import type { Add } from "./checkTimes.ts";
import type { Flow } from "./flow.ts";

/** Was direkt nach der Szene kommt: ein Raumwechsel, die nächste Szene oder nichts davon */
export type Next = { room?: string; scene?: string };
const AJAR = 0.001;
const doorsOf = ({ plays = [] }: Scene) => plays.flatMap((play, i) => (play.do === "door" ? [{ play, i }] : []));

/**
 * `scene.end-jump` für Türen. Offen bleiben darf eine nur, wenn man es nicht sieht: Das Spiel endet auf diesem Bild, der Raum wechselt mit
 * Blende oder Schnitt, oder die nächste Szene im selben Raum führt dieselbe Tür weiter.
 */
export function checkDoors(scene: Scene, { passages, scenes }: Pick<Room3D, "passages" | "scenes">, flows: readonly Flow[], next: readonly Next[], add: Add): void {
  const hidden = ({ door }: PlayOf<"door">, { room, scene: follows }: Next) => (room !== undefined ? passages[room] !== undefined : follows !== undefined && scenes[follows] !== undefined && doorsOf(scenes[follows]).some((d) => d.play.door === door));
  const changes = (f: Flow) => { const to = f.events.findLast((e) => e.kind === "room")?.name; return to !== undefined && passages[to] !== undefined; };
  if (flows.every((f) => f.over || changes(f))) return;
  // Führen zwei Bausteine dieselbe Tür, gilt der letzte.
  for (const { play, i } of doorsOf(scene).filter(({ play }, n, all) => all.findLastIndex((d) => d.play.door === play.door) === n)) {
    const [t, open] = curveAt(play.open).keys.at(-1)!;
    if (open <= AJAR || (next.length > 0 && next.every((n) => hidden(play, n)))) continue;
    add("scene.end-jump", `plays[${i}].open`, `„${play.door}“ steht am Ende bei ${open} offen und spränge nach der Szene zu. Die Kurve bei 0 enden lassen, etwa [${t + 1.5}, 0]`);
  }
}
