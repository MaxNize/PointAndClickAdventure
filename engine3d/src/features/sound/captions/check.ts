// Prüft die Texte zu Geräuschen (`caption`). Sobald ein Raum einen hat, liest man dort im Dunkeln mit: Dann braucht jedes Geräusch mit
// einem Ort einen, und keiner steht an einem Klang, der von nirgendwo kommt.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Room } from "@engine/core/schema/index.ts";
import type { Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import type { Room3D } from "../../../world/schema.ts";
import { BLOCKS } from "../blocks/index.ts";
import { SCENE_KEY } from "../board.ts";
import { ownerOf, PICK_UP } from "../cues.ts";
import { hasCaptions } from "./index.ts";

type Place = "raum" | "figur" | "selbst" | "szene" | undefined;
/** Diese Arten haben keinen Ort: Sie klingen überall im Raum. */
const EVERYWHERE = new Set<string | undefined>(["hall", "music", undefined]);
const isPickUp = (key: string) => key === PICK_UP || key.startsWith(`${PICK_UP}-`);
const showsClip = (room: Room3D, clip: string | undefined) => Object.values(room.actors).some((a) => a.clips.some((c) => c.clip === clip));
/** Ein Geräusch, das nur eine Szene ruft. Ob sie einen Ort mitgibt, steht in ihrem Code: Ein Text ist erlaubt, aber nicht verlangt. */
const isCalled = (key: string, { phase }: Room3D["sounds"][string], kind: string | undefined) => kind === "hit" && phase === undefined && key.startsWith(SCENE_KEY);
/** Woher kommt der Klang? Dieselbe Reihenfolge wie `objectOf` (place.ts). `gestures`: Bewegungen aller Figuren */
function placeOf(room: Room3D, key: string, gestures: ReadonlySet<string>): Place {
  const { sound, node, phase } = room.sounds[key]!, kind = BLOCKS[sound]?.kind;
  if (EVERYWHERE.has(kind)) return undefined;
  if (kind === "floor") return "figur";
  if (node !== undefined || ownerOf(key, [...Object.keys(room.hotspots), ...room.assets.map((a) => a.id)])) return "raum";
  if (isCalled(key, room.sounds[key]!, kind)) return "szene";
  if (isPickUp(key)) return "selbst";
  return showsClip(room, phase) || gestures.has(key) ? "figur" : undefined;
}

const gesturesOf = (content: Pick<ContentIndex, "characters">) => new Set([...content.characters.values()].flatMap((c) => Object.keys((c as { animations?: object }).animations ?? {})));

export function checkCaptions({ room, origins }: ComposedRoom, def: Pick<Room, "characters">, content: Pick<ContentIndex, "characters">): Issue[] {
  if (!hasCaptions(room)) return [];
  const gestures = gesturesOf(content), others = (def.characters ?? []).length > 0;
  return Object.entries(room.sounds).flatMap(([key, { sound, caption }]): Issue[] => {
    const place = placeOf(room, key, gestures), at = { level: "error" as const, file: origins.get(`sounds.${key}`) ?? `world3d/${room.id}/sounds.json`, path: `sounds.${key}` };
    if (caption) return place || !BLOCKS[sound] ? [] : [{ ...at, code: "room3d.caption-place", path: `${at.path}.caption`, message: "der Klang hat keinen Ort, sein Text wüsste nicht, wohin. Es fehlt „node“, oder der Schlüssel beginnt mit einem Hotspot oder Asset" }];
    // Die eigenen Schritte und Griffe kennt man. Ohne andere Figuren gibt es keine fremden.
    const needed = place === "raum" || (place === "figur" && (others || BLOCKS[sound]!.kind !== "floor"));
    return needed ? [{ ...at, code: "room3d.caption-missing", message: "in diesem Raum stehen Geräusche als Text, dieses hat keinen. Erwartet \"caption\": { \"text\", \"loud\" }" }] : [];
  });
}
