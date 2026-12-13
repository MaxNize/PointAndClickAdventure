// Studio-Bühne des Testraums (FA-DEV-17, Architektur: Testraum): ein generierter Raum mit hellem, neutralem Hintergrund,
// auf dem dunkle Scherenschnitt-Figuren gut zu sehen sind. Boden mit Raster und Horizont, begehbar ist der Boden.
// Die Tiefe kommt aus dem Setup. Das SVG folgt dem Asset-Vertrag (viewBox, nur `layer-background`, kein Text, kein Style).
import type { RoomEntry } from "../../../core/content/load.ts";
import type { Room } from "../../../core/schema/index.ts";

/** ID der Bühne. Verstößt absichtlich gegen die ID-Regel und fällt so mit keinem Raum des Inhalts zusammen. */
export const STAGE_ID = "_buehne";
/** Spawn, an dem die Spielfigur ohne `playerAt` steht. Jede Bühne hat ihn. */
export const STAGE_SPAWN = "start";

const HORIZON = 560;
const FLOOR = { left: 40, right: 1880, top: 600, bottom: 1050 };
const VANISH = { x: 960, y: 200 };

/** Raumdefinition des Studios, ohne Platzierungen. Die trägt `deriveContent` ein. */
export function studioDef(depth: Room["depth"]): Room {
  const { left, right, top, bottom } = FLOOR;
  return {
    schemaVersion: 1,
    id: STAGE_ID,
    name: "Studio",
    walkable: { outer: [[left, top], [right, top], [right, bottom], [left, bottom]] },
    depth,
    spawns: { [STAGE_SPAWN]: { x: 960, y: 860, facing: "front" } },
  };
}

/** x am Horizont für eine Rasterlinie, die am unteren Rand bei `x` endet: Fluchtpunkt über der Bildmitte. */
const atHorizon = (x: number) => VANISH.x + ((x - VANISH.x) * (HORIZON - VANISH.y)) / (1080 - VANISH.y);

function gridLines(): string {
  const lines: string[] = [];
  for (let x = -960; x <= 2880; x += 160) lines.push(`M${atHorizon(x).toFixed(1)} ${HORIZON}L${x} 1080`);
  // Querlinien rücken zum Horizont hin zusammen (Perspektive).
  for (let i = 1; i <= 8; i++) lines.push(`M0 ${(HORIZON + (1080 - HORIZON) * (i / 8) ** 1.6).toFixed(1)}H1920`);
  return lines.join("");
}

/** SVG-Text des Studios. Ohne Tiefe: Die Tiefe wirkt nur auf die Skalierung der Figuren, nicht auf das Bild. */
export function studioSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080">',
    "<defs>",
    '<linearGradient id="wand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e5dd"/><stop offset="1" stop-color="#d4cec3"/></linearGradient>',
    '<linearGradient id="boden" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9c2b5"/><stop offset="1" stop-color="#b3ab9c"/></linearGradient>',
    "</defs>",
    '<g id="layer-background">',
    `<rect x="0" y="0" width="1920" height="${HORIZON}" fill="url(#wand)"/>`,
    `<rect x="0" y="${HORIZON}" width="1920" height="${1080 - HORIZON}" fill="url(#boden)"/>`,
    `<path d="${gridLines()}" fill="none" stroke="#9d9486" stroke-width="2"/>`,
    `<path d="M0 ${HORIZON}H1920" stroke="#8a8174" stroke-width="3"/>`,
    "</g>",
    "</svg>",
  ].join("");
}

/** Studio als Raumeintrag wie aus dem Inhalt. `file` nennt Fehlermeldungen den Ursprung. */
export const studioRoom = (depth: Room["depth"]): RoomEntry => ({ def: studioDef(depth), svg: studioSvg(), file: "testraum/studio" });
