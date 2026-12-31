// Höchstens 2,0 Mio. Dreiecke im Blickfeld, samt Figuren in der normalen Fassung (FA-E-45). Gezählt wird im laufenden Spiel, denn Gras, Laub
// und vieles andere baut erst der Code. Schatten und Spiegelungen zählen nicht. Die Grenze steht in tools/check/sceneLimits.json.
import { ROOT } from "../../lib/alias.mjs";
import { gameDirs } from "../../lib/games.mjs";
import { runNode } from "../exec.mjs";
import { judge, summary, worstPerRoom } from "../sceneRules.mjs";

/** So weit darf die Zählung von dem abweichen, was der Renderer im Hauptpass gezeichnet hat. Durchsichtiges mit zwei Seiten zeichnet er zweimal. */
const SLACK = 0.02;

/** @param {{ sights: (import("../sceneRules.mjs").Sight & { drawn: number })[], errors: string[], fine: Record<string, number> }} tour Ergebnis von sceneTour.mjs */
export function checkSights(game, { sights, errors, fine }) {
  const { errors: over, hints } = judge(game, sights), off = sights.filter((s) => Math.abs(s.drawn - s.total) > SLACK * s.drawn);
  const found = [...errors.map((e) => `${game}: ${e}`), ...over];
  if (off.length) found.push(`${game}: Die Zählung stimmt an ${off.length} von ${sights.length} Blicken nicht mit dem Bild überein, zuerst ${off[0].room}, ${off[0].view}: gezählt ${Math.round(off[0].total)}, gezeichnet ${Math.round(off[0].drawn)}`);
  // Gegenprobe: Bei einer Grenze von 1 fällt jeder Raum auf.
  const rooms = worstPerRoom(sights);
  if (!rooms.length || judge(game, sights, { error: 1, hint: 1 }).errors.length !== rooms.length) found.push(`${game}: Die Gegenprobe mit der Grenze 1 fällt nicht auf`);
  return { errors: found, notes: [`${game}: ${rooms.map((s) => summary(s, fine[s.room])).join(", ")}`, ...hints.map((h) => `Hinweis: ${h}`)] };
}

export default {
  name: "szenengrenze", order: 63, browser: true,
  async run() {
    const errors = [], notes = [];
    for (const { id } of gameDirs(ROOT)) {
      const { code, out } = await runNode(ROOT, ["--import", "./tools/lib/alias.mjs", "tools/check/sceneTour.mjs", id]), line = out.split("\n").find((l) => l.startsWith("ERGEBNIS "));
      if (!line) { errors.push(`${id}: Der Rundgang endete mit Code ${code}: ${out.slice(-600)}`); continue; }
      const found = checkSights(id, JSON.parse(line.slice(9)));
      errors.push(...found.errors); notes.push(...found.notes);
    }
    return { errors, info: notes.join("\n       ") };
  },
};
