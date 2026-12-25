// `npm run figur -- … --bericht`: baut jede Figur, prüft sie wie `check` und gibt ihr eine Ampel. Ergebnis und GLB liegen in
// assets-out/pruefung/, ohne etwas im Projekt zu ändern. Der Betrachter zeigt sie mit viewer.html?scene=bogen.
import fs from "node:fs";
import path from "node:path";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { promisedClips } from "../../assets-src/kit/import/delivery.ts";
import { asDelivered, defineFigure } from "../../assets-src/kit/import/figure.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { fineOf } from "../../assets-src/kit/figur/limits.ts";
import { loadFigure } from "../check/figure.ts";
import { pairErrors } from "../check/figurePair.ts";
import { checkVersions, type Versions } from "../check/figureVersions.ts";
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
const check = (glbs: Versions, { plan, spec }: Adopted) => checkVersions(glbs, figureSchema.parse(spec), animationsOf(asDelivered(plan)) as Record<string, { duration: number }>, { delivered: true, promised: promisedClips(plan.delivery.profile), changes: plan.changes })
  .catch((e: Error) => ({ errors: [e.message], warnings: [], info: "" }));

/** Baut jede Fassung, ohne etwas zu schreiben. */
export async function buildVersions({ plan, fine }: Pick<Adopted, "plan" | "fine">): Promise<Versions> {
  const normal = await buildAsset(defineFigure(plan)), other = fine && await buildAsset(defineFigure(fine));
  return { normal: normal.glb, fine: other?.glb };
}
/** Worin die feine Fassung von der normalen abweicht, mit Code. Ohne feine Fassung nichts. */
export const apartOf = async ({ normal, fine }: Versions): Promise<string[]> => (fine ? pairErrors(await loadFigure(normal), await loadFigure(fine)) : []);

/** Baut die Figur, prüft sie wie `check` und schreibt GLB, Angaben und Urteil nach `folder`, eine feine Fassung als `<id>-fein.glb`. */
export async function verdictOf(folder: string, adopted: Adopted, built?: Versions): Promise<Verdict> {
  const { id, spec } = adopted, fineGlb = path.join(folder, `${fineOf(id)}.glb`);
  figureSchema.parse(spec);
  const glbs = built ?? await buildVersions(adopted), { errors, warnings, info } = await check(glbs, adopted), verdict: Verdict = { id, light: lightOf(errors, warnings), info, errors, warnings };
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, `${id}.glb`), glbs.normal);
  if (glbs.fine) fs.writeFileSync(fineGlb, glbs.fine); else fs.rmSync(fineGlb, { force: true });
  fs.writeFileSync(path.join(folder, `${id}.json`), JSON.stringify(spec));
  fs.writeFileSync(path.join(folder, `${id}.urteil.json`), JSON.stringify(verdict));
  return verdict;
}

export async function judge(root: string, adopted: Adopted, built: Versions): Promise<string> {
  const folder = path.join(root, FOLDER), { light, info, errors, warnings } = await verdictOf(folder, adopted, built);
  fs.writeFileSync(path.join(folder, "bericht.md"), table(folder));
  return `Ampel ${light}: ${[...errors, ...warnings].join(" · ") || info}`;
}
