// `npm run neu -- figur <id>` und `gegenstand <id>`: Platzhalter samt der Zeile, die sie in einen Raum stellt.
import type { Room } from "@engine/core/schema/index.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { ROOT } from "../lib/alias.mjs";
import { fail, readJson, type Lines, type Plan } from "./files.ts";
import { freeSpot } from "./places.ts";
import { titled } from "./room.ts";

/** Raum, in dem der Platzhalter stehen soll */
export type Spot = { id: string; def: Room; room: Room3D };
type Site = { content: string; world: string };

const PERSON = "unbekannte-person";
/** Vorlage aus dem Repo, nicht aus dem Ziel: Tests schreiben in einen anderen Ordner. */
const personFile = (file: string) => readJson<Record<string, unknown>>(ROOT, file) ?? fail("scaffold.template-missing", `${file} fehlt, daraus entsteht jede neue Figur`);

/** `reach`: Abstand des Standplatzes in Einheiten */
function placed(spot: Spot | undefined, { content }: Site, reach: number, entry: (at: { x: number; y: number }, walkTo: { x: number; y: number }) => Record<string, unknown>): Lines[] {
  if (!spot) return [];
  const free = freeSpot(spot.def, spot.room.assets, reach);
  if (!free) return fail("scaffold.no-place", `In „${spot.id}“ ist auf der begehbaren Fläche kein Platz frei`);
  const [x, y] = free.at, [wx, wy] = free.walkTo;
  return [{ file: `${content}/rooms/${spot.id}/room.json`, add: entry({ x, y }, { x: wx, y: wy }) }];
}

export function planFigure(id: string, spot: Spot | undefined, site: Site): Plan {
  const dir = `${site.content}/characters/${id}`, say = (text: string, speaker?: string) => [{ type: "say", text, ...(speaker && { speaker }) }];
  return {
    files: {
      [`assets-src/${id}/index.ts`]: `// Platzhalter von „npm run neu“, bis es die echte Figur gibt: docs/handbuch/11-geruest.md.\nimport { placeholderFigure } from "../kit/import/placeholder.ts";\n\nexport default await placeholderFigure("${id}", { stoff: "umriss" });\n`,
      [`${dir}/character.json`]: { ...personFile(`assets-src/${PERSON}/inhalt/character.json`), id, name: titled(id) },
      [`${dir}/animations.json`]: personFile(`assets-src/${PERSON}/inhalt/animations.json`),
      [`${site.world}/figuren/${id}.json`]: { ...personFile(`world3d/figuren/${PERSON}.json`), id },
    },
    lines: placed(spot, site, 120, (at, walkTo) => ({ characters: [{ character: id, ...at, facing: "front", walkTo, verbs: { look: say(`${titled(id)}.`), talk: say("Ich bin noch ein Platzhalter.", id) } }] })),
    next: [`npm run assets -- ${id}`, "npm run check -- room3d inhalt"],
  };
}

/** Ohne Modell zeichnet die Engine den grauen Körper selbst (src/world/actorItem.ts). */
export function planItem(id: string, spot: Spot | undefined, site: Site): Plan {
  return {
    files: { [`${site.content}/items/${id}/item.json`]: { schemaVersion: 1, id, name: titled(id), description: "Noch ein Platzhalter.", type: "quest", maxCount: 1 } },
    lines: placed(spot, site, 80, (at, walkTo) => ({ items: [{ item: id, ...at, walkTo }] })),
    next: ["npm run check -- room3d inhalt"],
  };
}
