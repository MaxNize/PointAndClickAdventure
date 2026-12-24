// Baut geänderte Assets und prüft jede GLB gegen den Vertrag.
import fs from "node:fs";
import path from "node:path";
import { buildAssets, OUT } from "../../assets/build.mjs";
import { checkGlb } from "../glb.mjs";

/** Ab diesem Anteil am Budget kommt ein Hinweis: 20 % Luft sind erwünscht. Kein Fehler, auch nicht mit CHECK_STRICT. */
const ROOMY = 0.8;

/** Meldungen zu einem Asset: Es baut nicht, oder seine GLB bricht Regeln. */
export const failures = ({ id, error }, found = { errors: [] }) => (error ? [`${id}: baut nicht (asset.build-failed)\n${error}`] : found.errors.map((e) => `${id}: ${e}`));

export default {
  name: "assets", order: 50,
  async run() {
    const errors = [], tight = [], results = await buildAssets();
    for (const { id, error, report } of results) {
      if (error) { errors.push(...failures({ id, error })); continue; }
      const found = checkGlb(fs.readFileSync(path.join(OUT, `${id}.glb`)), report.budget);
      errors.push(...failures({ id }, found));
      if (found.triangles > report.budget.triangles * ROOMY) tight.push(id);
    }
    return { errors, info: `${results.length} Assets${tight.length ? `, über 80 % vom Budget: ${tight.join(", ")}` : ""}` };
  },
};
