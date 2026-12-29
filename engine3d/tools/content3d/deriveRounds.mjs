// Schrittrunden (FA-E-71, FA-E-72) aus der Demo mit den Punkten aus grundriss.json, Abschnitt „runden“.
import { DeriveError, position, sameKeys } from "./deriveError.mjs";

/**
 * Setzt die Punkte einer Schrittrunde und bei Wächtern die Kreise. `plaetze`: je Punkt (Rundgang) oder Aufgabe (Wächter) `at`, `facing`
 * und freiwillig `walkTo`, `kreise`: je Figur `at` und `radius`.
 */
function applyRound(round, plan, file) {
  if (!plan) throw new DeriveError("grundriss.missing", file, `Schrittrunde „${round.id}“ fehlt in grundriss.json unter „runden“`);
  const spots = round.rule === "walk" ? new Map(round.path.map((p) => [p.id, p])) : new Map(Object.entries(round.tasks)), figures = round.figures ?? [], { plaetze, kreise = {} } = plan;
  sameKeys(file, "Punkte", [...spots.keys()], Object.keys(plaetze));
  sameKeys(file, "Kreise", figures.map((f) => f.figure), Object.keys(kreise));
  for (const [id, spot] of spots) {
    const { at, facing, walkTo } = plaetze[id];
    delete spot.walkTo;
    Object.assign(spot, position(at), { facing }, walkTo && { walkTo: position(walkTo) });
  }
  for (const f of figures) f.zone = { ...position(kreise[f.figure].at), radius: kreise[f.figure].radius };
}

export function applyRounds(json, plans = {}) {
  for (const [file, value] of json) if (file.startsWith("rounds/")) applyRound(value, plans[value.id], file);
  for (const id of Object.keys(plans)) if (!json.has(`rounds/${id}.json`)) throw new DeriveError("grundriss.unknown", `rounds/${id}.json`, "Schrittrunde steht in grundriss.json, aber nicht in content3d");
}
