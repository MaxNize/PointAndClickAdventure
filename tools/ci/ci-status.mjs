// Sammelstelle der CI (EP-02): Der Pflicht-Check `ci-status` ist nur grün, wenn jeder Job `success` meldet.
// `skipped`, `cancelled` und `failure` sind rot, ebenso eine leere Liste. Eingabe: Umgebungsvariable `JOBS` (toJSON(needs)).
import { pathToFileURL } from "node:url";

/** Namen und Ergebnis aller Jobs, die nicht erfolgreich waren. */
export const nichtGruen = (needs) => Object.entries(needs).filter(([, job]) => job?.result !== "success").map(([name, job]) => `${name} (${job?.result ?? "ohne Ergebnis"})`);

export function status(text) {
  let needs;
  try { needs = JSON.parse(text ?? ""); } catch { needs = {}; }
  const namen = Object.keys(needs ?? {});
  if (!namen.length) { console.error("ci.jobs_missing .github/workflows/ci.yml JOBS nennt keinen Job"); return 1; }
  const rot = nichtGruen(needs);
  if (rot.length) { console.error(`ci.job_failed .github/workflows/ci.yml nicht erfolgreich: ${rot.join(", ")}`); return 1; }
  console.log(`ci-status: alle ${namen.length} Jobs erfolgreich (${namen.join(", ")}).`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = status(process.env.JOBS);
