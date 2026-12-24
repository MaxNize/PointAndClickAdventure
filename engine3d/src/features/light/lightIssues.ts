// Funde an den Lampen eines Raums für `npm run check` (Schritt room3d): falsche Verweise, volle Plätze, fehlendes Hauptlicht und
// Lampen, die das Spiel nie liest. Geprüft wird genau die Auswahl, die auch das Spiel nimmt (rooms.ts). Die Texte aus values.ts,
// shared.ts und seats.ts beginnen mit ihrem Code, hier wird daraus ein Fund mit Datei.
import type { Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import { FLASHING, ownLamps } from "./rooms.ts";
import { checkSeats } from "./seats.ts";
import { readLight } from "./shared.ts";

/** Lampen außerhalb von `lights.json`, die auch kein Effekt als Blitz nimmt: Im Spiel fehlen sie. */
function strayLamps(own: string, { room, origins }: ComposedRoom, known: object): Issue[] {
  return Object.keys(room.lights).filter((name) => !Object.hasOwn(known, name) && !FLASHING.has(room.emitters[name]?.effect as never)).map((name) => ({
    level: "error", code: "light.file-wrong", file: origins.get(`lights.${name}`) ?? own, path: `lights.${name}`,
    message: `Lampen des Raums stehen in ${own}, diese hier bliebe im Spiel aus. In anderen Dateien nur der Blitz eines gleichnamigen Effekts (${[...FLASHING].join(", ")})`,
  }));
}

export function lightIssues(id: string, composed: ComposedRoom): Issue[] {
  const file = `world3d/${id}/lights.json`, { look } = composed.room, lights = ownLamps(id, composed), stray = strayLamps(file, composed, lights);
  const issue = (text: string): Issue => {
    const [, code, message] = /^(light\.[a-z-]+): ([^]+)$/.exec(text) ?? [];
    if (!code || !message) throw new Error(text);
    return { level: "error", code, file, message };
  };
  try {
    const values = readLight(id, { look, lights });
    // mainLight.ts nimmt die erste Lampe mit Schatten und bricht ohne sie den Start ab.
    const main = values.lights.some((l) => l.shadow) ? [] : [issue(`light.shadow-missing: „${id}“ hat ein „look“, aber keine Lampe mit „shadow“ (ohne „figures“). Die erste solche ist das Hauptlicht, ohne es startet das Spiel nicht`)];
    return [...stray, ...main, ...checkSeats(values).map(issue)];
  } catch (e) { return [...stray, issue((e as Error).message)]; }
}
