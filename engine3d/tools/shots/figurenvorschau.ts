// Schnelles Bild einer gebauten Figur ohne Browser: `npm run figurenvorschau -- <id> [ansicht …]`. Zeigt Form und Umriss, nicht den Stoff.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { ROOT } from "../lib/alias.mjs";
import { freeName, missing } from "./figur/ablage.mjs";
import { draw, piecesOf, png, type Camera, type Piece } from "./figur/raster.ts";

/** Lage und Ausschnitt je Ansicht, gemessen an der Höhe der Figur */
const VIEWS: Record<string, { yaw: number; pitch?: number; at: number; span: number }> = {
  vorn: { yaw: 0, at: 0.5, span: 1.12 }, seite: { yaw: 90, at: 0.5, span: 1.12 }, hinten: { yaw: 180, at: 0.5, span: 1.12 }, schraeg: { yaw: 32, pitch: 4, at: 0.5, span: 1.12 },
  kopf: { yaw: 25, at: 0.9, span: 0.3 }, "kopf-hinten": { yaw: 200, at: 0.88, span: 0.34 }, oberkoerper: { yaw: 20, at: 0.75, span: 0.55 }, beine: { yaw: 25, at: 0.2, span: 0.5 },
};
const FIRST = ["vorn", "seite", "hinten", "kopf"];
const HELP = `npm run figurenvorschau -- <id> [ansicht …] [Optionen]
  [ansicht …]       ${Object.keys(VIEWS).join(", ")} (Vorgabe ${FIRST.join(", ")})
  --netz <a,b>      nur diese Netze zeichnen, z. B. --netz haar
  --size <n>        Bildpunkte je Ansicht (Vorgabe 800)
  --out <datei>     Zieldatei (Vorgabe test-results/figurenvorschau/<id>.png, mit Nummer, wenn es sie schon gibt)`;

export function camerasFor(views: readonly string[], pieces: readonly Piece[]): Camera[] {
  let height = 0;
  for (const { position } of pieces) for (let i = 1; i < position.length; i += 3) height = Math.max(height, position[i]!);
  return views.map((name) => {
    const v = VIEWS[name];
    if (!v) throw new Error(`shots.view-unknown: Die Ansicht „${name}“ gibt es nicht. Es gibt: ${Object.keys(VIEWS).join(", ")}`);
    return { yaw: v.yaw, pitch: v.pitch ?? 0, at: [0, v.at * height, 0], span: v.span * height };
  });
}

export function onlyMeshes(pieces: readonly Piece[], names?: readonly string[]): readonly Piece[] {
  const wrong = names?.find((n) => !pieces.some((p) => p.name === n));
  if (wrong !== undefined) throw new Error(`shots.mesh-unknown: Das Netz „${wrong}“ gibt es nicht. Es gibt: ${[...new Set(pieces.map((p) => p.name))].join(", ")}`);
  return names ? pieces.filter((p) => names.includes(p.name)) : pieces;
}

function target(id: string, out?: string): string {
  if (out && fs.existsSync(out)) throw new Error(`shots.exists: „${out}“ gibt es schon. Bilder werden nie überschrieben, nimm einen anderen Namen`);
  const dir = out ? path.dirname(path.resolve(out)) : path.join(ROOT, "test-results/figurenvorschau");
  fs.mkdirSync(dir, { recursive: true });
  return out ? path.resolve(out) : freeName(dir, id);
}

function preview(id: string, views: readonly string[], { netz, size = "800", out }: { netz?: string | undefined; size?: string | undefined; out?: string | undefined }): string {
  const problem = missing([id]), points = Number(size);
  if (problem) throw new Error(problem);
  if (!Number.isInteger(points) || points < 100 || points > 3000) throw new Error("--size erwartet eine ganze Zahl von 100 bis 3000");
  const all = piecesOf(fs.readFileSync(path.join(ROOT, "assets-out", `${id}.glb`))), cameras = camerasFor(views, all), shown = onlyMeshes(all, netz?.split(",")), file = target(id, out);
  fs.writeFileSync(file, png(draw(shown, cameras, points)));
  return file;
}

function main(): number {
  const text = { type: "string" } as const, { values, positionals: [id, ...views] } = parseArgs({ allowPositionals: true, options: { netz: text, size: text, out: text, help: { type: "boolean" } } });
  if (values.help || !id) { console.log(HELP); return values.help ? 0 : 2; }
  console.log(`Bild: ${preview(id, views.length ? views : FIRST, values).replaceAll("\\", "/")}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) try { process.exit(main()); } catch (e) { console.error(`FEHLER ${(e as Error).message}`); process.exit(1); }
