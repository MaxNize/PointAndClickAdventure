// Rechnet die Bewegung des Riemens für world3d/werkstatt/riemen.json aus den Maßen. `node assets-src/wandzahnrad/motions.ts`
// druckt die Einträge, der Test vergleicht sie mit der Datei.
import { pathToFileURL } from "node:url";
import { BELT, DRIVER, MARKS, PATH, RATIO, RPM } from "./layout.ts";

const round = (v: number, n = 4) => Number(v.toFixed(n)) + 0;
/** Umläufe des Riemens je Minute. Rad, Rollen und Nähte hängen an dieser einen Phase, nichts rutscht. */
export const BELT_RPM = round((2 * Math.PI * (DRIVER.r + BELT.thickness / 2) * RPM) / PATH.length, 6);

/** Punkte eines Umlaufs für etwas, das in Ruhe beim Anteil `start` auf dem Riemen sitzt. */
function keys(start: number, step = 15) {
  const from = start * PATH.length, home = PATH.at(from), stops = PATH.stops(step).map((s) => (s - from + PATH.length) % PATH.length).filter((s) => s > 1e-6).sort((a, b) => a - b);
  const line = [0, ...stops].map((s) => { const p = PATH.at(from + s); return [round(s / PATH.length, 6), round(p.at[0] - home.at[0]), round(p.at[1] - home.at[1]), round(p.turn - home.turn, 2)]; });
  const channel = (i: number, last: [number, number][]) => [...line.map((p): [number, number] => [p[0], p[i]]), ...last];
  // Eine ganze Umdrehung je Umlauf: Der letzte Punkt muss gleich dem ersten sein, deshalb springt rz in 0,1 ms zurück.
  return { x: channel(1, [[1, 0]]), y: channel(2, [[1, 0]]), rz: channel(3, [[0.999998, -360], [1, 0]]) };
}

export function beltMotions(): Record<string, object> {
  const out: Record<string, object> = {
    "wandrad": { type: "spin", node: "part:zahnrad-wand", rpm: -RPM, phase: "riemen" },
    "wandrad-spannrolle": { type: "geared", node: "pivot:spannrolle", from: "wandrad", ratio: round(RATIO.idler) },
    "spender-scheibe": { type: "geared", node: "pivot:riemenscheibe", from: "wandrad", ratio: round(RATIO.driven) },
  };
  for (const [name, start] of Object.entries(MARKS)) for (const [channel, k] of Object.entries(keys(start))) out[`riemen-${name}-${channel}`] = { type: "cycle", node: `pivot:${name}`, phase: "riemen", channel, keys: k };
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`"riemen": { "rpm": ${BELT_RPM}, "upSec": 0, "downSec": 0 }\n` + Object.entries(beltMotions()).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n"));
}
