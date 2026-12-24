// `npm run check` führt alle Prüfschritte aus tools/check/steps/ aus, `npm run check -- tsc test` nur die genannten,
// `npm run check -- --ohne-browser` alle, die weder Browser noch Grafikkarte brauchen (für die CI).
// Ein Paket hängt eine Prüfung ein, indem es eine Datei dort anlegt. Es gibt keine gemeinsame Liste.
// Vertrag eines Schritts: `export default { name, order?, browser?, run(ctx) }`. `browser: true` heißt: braucht einen Browser. `run` gibt { errors, warnings?, info? } zurück.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../lib/alias.mjs";

/** Lädt alle Schritte eines Ordners, sortiert nach `order` (Vorgabe 100), dann nach Name. */
export async function loadSteps(dir) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
  const steps = await Promise.all(files.map(async (f) => (await import(pathToFileURL(path.join(dir, f)).href)).default));
  steps.forEach((s, i) => {
    if (typeof s?.name !== "string" || typeof s.run !== "function") throw new Error(`Prüfschritt ${files[i]} exportiert kein { name, run }`);
  });
  return steps.sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.name.localeCompare(b.name));
}

const NO_BROWSER = "--ohne-browser";

/** Lässt mit `--ohne-browser` weg, was einen Browser braucht. */
export const selectSteps = (steps, args) => (args.includes(NO_BROWSER) ? steps.filter((s) => !s.browser) : steps);

/** Führt die Schritte nacheinander aus. Ein Absturz zählt als Fehler. Gibt die Zahl der roten Schritte zurück. */
export async function runSteps(steps, ctx, log = console.log) {
  let failed = 0;
  for (const step of steps) {
    const start = performance.now();
    let result;
    try { result = await step.run(ctx); } catch (e) { result = { errors: [e?.stack ?? String(e)] }; }
    // Ein Schritt ohne `errors`-Liste ist kaputt und darf nicht als grün durchgehen.
    const errors = Array.isArray(result?.errors) ? [...result.errors] : [`Schritt gab keine Fehlerliste zurück`];
    const warnings = result?.warnings ?? [];
    if (ctx.strict) errors.push(...warnings);
    else for (const w of warnings) log(`  Warnung  ${w}`);
    for (const e of errors) log(`  Fehler   ${e}`);
    if (errors.length) failed++;
    log(`${errors.length ? "ROT " : "ok  "} ${step.name} (${((performance.now() - start) / 1000).toFixed(1)} s)${result?.info ? ` ${result.info}` : ""}`);
  }
  return failed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), wanted = args.filter((a) => a !== NO_BROWSER);
  const all = selectSteps(await loadSteps(path.join(ROOT, "tools/check/steps")), args);
  const unknown = wanted.filter((w) => !all.some((s) => s.name === w));
  if (unknown.length) {
    console.error(`Unbekannter Prüfschritt: ${unknown.join(", ")}. Es gibt: ${all.map((s) => s.name).join(", ")}`);
    process.exit(2);
  }
  // CHECK_STRICT=1 macht Warnungen zu Fehlern (z. B. fehlende Assets).
  const failed = await runSteps(wanted.length ? all.filter((s) => wanted.includes(s.name)) : all, { root: ROOT, strict: process.env.CHECK_STRICT === "1" });
  console.log(failed ? `check: ${failed} Schritt(e) rot` : "check: grün");
  process.exit(failed ? 1 : 0);
}
