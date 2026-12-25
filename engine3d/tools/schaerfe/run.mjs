// `npm run schaerfe` zeigt je Raum, Material und Asset, wie viele Bildpunkte ein Punkt des feinsten Musters füllt.
// Ohne Angabe die Demo, sonst `npm run schaerfe -- --spiel hauptspiel` oder `GAME=hauptspiel`. Mit `alles` auch, was klein im Bild ist.
// `npm run schaerfe -- messen` misst die Muster vorher im Browser neu. Nötig nach jeder Änderung an einem Rezept.
import fs from "node:fs";
import { parseArgs } from "node:util";
import { ROOT, WORLD_DIR } from "../lib/alias.mjs";
import { gameNamed } from "../lib/games.mjs";
import { patternKey, TABLE } from "./key.mjs";
import { lightMaps } from "./lightMap.ts";
import { describe, line, rate, worst } from "./rate.ts";
import { lookAtRooms } from "./rooms.ts";

const { positionals: args, values: { spiel } } = parseArgs({ allowPositionals: true, options: { spiel: { type: "string" } } }), all = args.includes("alles"), world = spiel === undefined ? WORLD_DIR : gameNamed(spiel).world;
if (args.includes("messen")) console.log(`${Object.keys(await (await import("./measure.mjs")).measure()).length} Materialien gemessen`);
const { key, points } = JSON.parse(fs.readFileSync(TABLE, "utf8")), { rows, missing, surfaces } = lookAtRooms(ROOT, undefined, world), { rated } = rate(rows, points);
if (key !== patternKey()) console.log("Achtung: Rezepte seit der Messung geändert. Neu messen: npm run schaerfe -- messen");
console.log(["Raum".padEnd(13), "Material".padEnd(17), "Asset".padEnd(21), "Fläche".padStart(9), "im Bild".padStart(7), "Punkt".padStart(8), "Std px".padStart(6), "nah px".padStart(6)].join(" "));
for (const r of rated) if (all || r.verdict !== "klein") console.log(line(r));
for (const r of worst(rated)) console.log(`Zu grob: ${describe(r)}`);
const rooms = new Set(rows.map((r) => r.room));
for (const { room, texel } of lightMaps(ROOT, surfaces)) if (rooms.has(room)) console.log(`Lichtkarte ${room}: mindestens ${(texel * 100).toFixed(1)} cm je Bildpunkt`);
if (missing.length) console.log(`Ohne GLB: ${missing.join(", ")}`);
