// Baut geänderte Assets und prüft jede GLB gegen den Vertrag. Zählt die Dreiecke je Raum.
import fs from "node:fs";
import path from "node:path";
import { composeRooms } from "../../../src/world/room3d.ts";
import { buildAssets, OUT } from "../../assets/build.mjs";
import { gameDirs } from "../../lib/games.mjs";
import { readWorld } from "../../world3d/readWorld.mjs";
import { checkGlb } from "../glb.mjs";

/** Ab diesem Anteil am Budget kommt ein Hinweis: 20 % Luft sind erwünscht. */
const ROOMY = 0.8;
const list = (title, items) => (items.length ? [`${title}: ${items.join(", ")}`] : []);

/** Meldungen zu einem Asset: Es baut nicht, oder seine GLB bricht Regeln. */
export const failures = ({ id, error }, found = { errors: [] }) => (error ? [`${id}: baut nicht (asset.build-failed)\n${error}`] : found.errors.map((e) => `${id}: ${e}`));

/** Summe der Dreiecke aller Assets eines Raums. Türen zählen in beiden Räumen, Figuren gar nicht. Was fehlt, steht dahinter. */
export function roomTriangles(rooms, triangles) {
  return [...rooms].map(([room, ids]) => {
    const missing = ids.filter((id) => !triangles.has(id)), sum = ids.reduce((all, id) => all + (triangles.get(id) ?? 0), 0);
    return `${room} ${sum.toLocaleString("de")}${missing.length ? ` (ohne ${missing.join(", ")})` : ""}`;
  });
}

/** Räume aller Spiele und ihre Assets, bei einer Schicht samt Beigaben. Raum-IDs sind über alle Spiele eindeutig. Fehler in world3d/ meldet der Schritt `room3d`. */
export const allRooms = (root) =>
  new Map(gameDirs(root).flatMap((game) => [...composeRooms(readWorld(root, game).files).rooms]).map(([id, { room }]) => [id, room.assets.map((a) => a.id)]));

/** Ergebnis des Schritts. Das Dreiecksbudget steht nur in `info`: Es macht nie rot, auch nicht mit CHECK_STRICT. */
export function summary(checked, rooms) {
  const good = checked.filter((c) => c.found), heavy = good.filter((c) => c.found.hints.length), tight = good.filter((c) => !heavy.includes(c) && c.found.triangles > c.budget.triangles * ROOMY);
  return {
    errors: checked.flatMap((c) => failures(c, c.found)),
    info: [`${checked.length} Assets`, ...list("Hinweis, über dem Budget", heavy.map((c) => `${c.id} ${c.found.hints.join(", ")}`)), ...list("über 80 % vom Budget", tight.map((c) => c.id)),
      ...list("Dreiecke je Raum ohne Figuren", roomTriangles(rooms, new Map(good.map((c) => [c.id, c.found.triangles]))))].join("; "),
  };
}

export default {
  name: "assets", order: 50,
  async run({ root }) {
    const checked = (await buildAssets()).map(({ id, error, report }) => (error ? { id, error } : { id, budget: report.budget, found: checkGlb(fs.readFileSync(path.join(OUT, `${id}.glb`)), report.budget) }));
    return summary(checked, allRooms(root));
  },
};
