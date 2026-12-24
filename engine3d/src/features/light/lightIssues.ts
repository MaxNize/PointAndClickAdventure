// Funde an den Lampen eines Raums für `npm run check` (Schritt room3d): falsche Verweise und volle Plätze. Die Texte aus
// values.ts, shared.ts und seats.ts beginnen mit ihrem Code, hier wird daraus ein Fund mit Datei.
import type { Issue } from "../../world/issues.ts";
import { checkSeats } from "./seats.ts";
import { readLight } from "./shared.ts";

type LightFile = Parameters<typeof readLight>[1];

export function lightIssues(room: string, file: LightFile): Issue[] {
  const issue = (text: string): Issue => {
    const [, code, message] = /^(light\.[a-z-]+): ([^]+)$/.exec(text) ?? [];
    if (!code || !message) throw new Error(text);
    return { level: "error", code, file: `world3d/${room}/lights.json`, message };
  };
  try { return checkSeats(readLight(room, file)).map(issue); } catch (e) { return [issue((e as Error).message)]; }
}
