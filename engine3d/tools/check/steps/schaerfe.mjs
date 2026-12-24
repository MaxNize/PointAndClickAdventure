// Ist jede Oberfläche fein genug für die Fläche, die sie füllt? Mustergröße aus tools/schaerfe/muster.json (im Browser
// gemessen) gegen die Größe im Bild der Standardansicht. Große Wände sollen so scharf sein wie Kleinteile davor.
import fs from "node:fs";
import { gameDirs } from "../../lib/games.mjs";
import { patternKey, TABLE } from "../../schaerfe/key.mjs";
import { describe, LIMIT, rate, worst } from "../../schaerfe/rate.ts";
import { lookAtRooms } from "../../schaerfe/rooms.ts";
import { SKIP } from "../../schaerfe/pattern.ts";

export default {
  name: "schaerfe", order: 42,
  run({ root }) {
    const { key, points } = JSON.parse(fs.readFileSync(TABLE, "utf8")), rows = gameDirs(root).flatMap(({ world }) => lookAtRooms(root, undefined, world).rows), { rated, unknown } = rate(rows, points), warnings = [];
    if (key !== patternKey()) warnings.push("Rezepte seit der Messung geändert. Neu messen: npm run schaerfe -- messen");
    for (const name of unknown) if (!SKIP.test(name)) warnings.push(`Material „${name}“ ist nicht gemessen. Neu messen: npm run schaerfe -- messen`);
    for (const r of worst(rated)) warnings.push(`${describe(r)}, erlaubt sind ${LIMIT.toLocaleString("de")}`);
    const hints = [...new Set(rated.filter((r) => r.verdict === "hinweis").map((r) => `${r.material} ${r.standardPx.toFixed(1)} Bildpunkte`))];
    return { errors: [], warnings, info: `${rated.length} Flächen${hints.length ? `, zur Kenntnis: ${hints.join(", ")}` : ""}` };
  },
};
