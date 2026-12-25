// `npm run figur -- … --bericht`: baut jede Figur, prüft sie wie `check` und gibt ihr eine Ampel. Ergebnis und GLB liegen in
// assets-out/pruefung/, ohne etwas im Projekt zu ändern. Der Betrachter zeigt sie mit viewer.html?scene=bogen.
import fs from "node:fs";
import path from "node:path";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { promisedClips } from "../../assets-src/kit/import/delivery.ts";
import { asDelivered, defineFigure } from "../../assets-src/kit/import/figure.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { checkFigure } from "../check/figureRules.ts";
import type { Adopted } from "./adopt.ts";
import { animationsOf } from "./derive.ts";

/** Grün: alles in den Grenzen. Gelb: nur Warnungen. Rot: so nimmt `check` sie nicht. */
export type Light = "grün" | "gelb" | "rot";
export type Verdict = { id: string; light: Light; info: string; errors: string[]; warnings: string[] };
const FOLDER = "assets-out/pruefung";

const lightOf = (errors: readonly string[], warnings: readonly string[]): Light => { if (errors.length) return "rot"; return warnings.length ? "gelb" : "grün"; };

/** Alle bisher geprüften Figuren als Tabelle, die schlechten zuerst. */
function table(folder: string): string {
  const all = fs.readdirSync(folder).filter((f) => f.endsWith(".urteil.json")).map((f) => JSON.parse(fs.readFileSync(path.join(folder, f), "utf8")) as Verdict), order: Light[] = ["rot", "gelb", "grün"];
  const rows = all.sort((a, b) => order.indexOf(a.light) - order.indexOf(b.light) || a.id.localeCompare(b.id)).map((v) => `| ${v.id} | ${v.light} | ${v.info} | ${[...v.errors, ...v.warnings].join("<br>")} |`);
  return `${order.map((l) => `${l}: ${all.filter((v) => v.light === l).length}`).join(", ")}\n\n| Figur | Ampel | Werte | Fehler und Warnungen |\n|---|---|---|---|\n${rows.join("\n")}\n`;
}

/** Bricht eine Regel ab statt zu melden, etwa bei einer Kette ohne Eintrag, ist das auch ein Fehler der Figur. Ihre GLB gibt es trotzdem. */
const check = (glb: Uint8Array, { plan, spec }: Adopted) => checkFigure(glb, figureSchema.parse(spec), animationsOf(asDelivered(plan)) as Record<string, { duration: number }>, { delivered: true, promised: promisedClips(plan.delivery.profile), changes: plan.changes })
  .catch((e: Error) => ({ errors: [e.message], warnings: [], info: "" }));

/** Baut die Figur, prüft sie wie `check` und schreibt GLB, Angaben und Urteil nach `folder`. */
export async function verdictOf(folder: string, adopted: Adopted): Promise<Verdict> {
  const { id, plan, spec } = adopted;
  figureSchema.parse(spec);
  const { glb } = await buildAsset(defineFigure(plan)), { errors, warnings, info } = await check(glb, adopted), verdict: Verdict = { id, light: lightOf(errors, warnings), info, errors, warnings };
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, `${id}.glb`), glb);
  fs.writeFileSync(path.join(folder, `${id}.json`), JSON.stringify(spec));
  fs.writeFileSync(path.join(folder, `${id}.urteil.json`), JSON.stringify(verdict));
  return verdict;
}

export async function judge(root: string, adopted: Adopted): Promise<string> {
  const folder = path.join(root, FOLDER), { light, info, errors, warnings } = await verdictOf(folder, adopted);
  fs.writeFileSync(path.join(folder, "bericht.md"), table(folder));
  return `Ampel ${light}: ${[...errors, ...warnings].join(" · ") || info}`;
}
