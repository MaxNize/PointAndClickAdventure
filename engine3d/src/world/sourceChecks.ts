// Prüft, ob es zu allem, was room.json in einen Raum stellt, ein Modell geben kann. Für Gegenstände zeichnet die Engine sonst einen
// grauen Körper (actorItem.ts). Figuren haben den nur mit Maßen in figures.ts: Jede andere wirft `figure.unknown`, der Aufbau des
// Raums scheitert dreimal (roomHost.ts), und die Tür dorthin wartet ohne Ende (transit.ts).
import type { ContentIndex } from "@engine/core/content/load.ts";
import { FIGURES } from "./figures.ts";
import type { Issue } from "./issues.ts";

type Known = {
  /** Gibt es assets-src/<id>/index.ts? */ hasSource(id: string): boolean;
  /** 3D-Dateien des Spiels samt Vorrat, Schlüssel `world3d/…` */ files: Readonly<Record<string, unknown>>;
};

/** Was der Figur fehlt, um im Raum zu stehen */
function missingOf(id: string, { hasSource, files }: Known): string[] {
  if (Object.hasOwn(FIGURES, id)) return [];
  const source = `assets-src/${id}/index.ts`, spec = `world3d/figuren/${id}.json`;
  return [...(hasSource(id) ? [] : [source]), ...(files[spec] ? [] : [spec])];
}

export function checkSources(content: Pick<ContentIndex, "rooms">, known: Known): Issue[] {
  return [...content.rooms].flatMap(([room, { def: { characters = [], items = [] } }]) => {
    const file = `content/rooms/${room}/room.json`, figures = characters.map((c) => c.character);
    return [
      ...figures.flatMap((id, i): Issue[] => {
        const missing = figures.indexOf(id) === i ? missingOf(id, known) : [];
        return missing.length ? [{ level: "error", code: "room3d.figure-missing", file, path: `characters[${i}].character`,
          message: `Zu „${id}“ fehlt ${missing.join(" und ")}, einen Graukasten hat sie nicht, und der Raum würde im Spiel nie fertig. Nächster Schritt: Platzhalter von Hand anlegen, wie ihn „npm run neu -- figur“ für neue Figuren schreibt (docs/handbuch/11-geruest.md, „Figur ohne Modell“), dann „npm run assets -- ${id}“` }] : [];
      }),
      ...items.flatMap(({ item }, i): Issue[] => (known.hasSource(item) ? [] : [{ level: "open", code: "item3d.asset-missing", file, path: `items[${i}].item`,
        message: `Zu „${item}“ fehlt assets-src/${item}/index.ts, bis dahin steht dort ein grauer Körper mit Namen. Nächster Schritt: das Modell bauen (docs/vertrag/gegenstand.md), dann „npm run assets -- ${item}“` }])),
    ];
  });
}
