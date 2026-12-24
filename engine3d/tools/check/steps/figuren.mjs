// Figuren nach Vertrag: Gelenke, Clips mit Länge, Schrittlänge, Fußgleiten, Breite in Ruhe, Umriss gegen das SVG.
// Geprüft wird jede Datei in world3d/figuren/. Die Assets sind da schon gebaut (Schritt `assets`).
// Hat sich an einer Figur und an der Prüfung nichts geändert, nennt der Schritt das gemerkte grüne Ergebnis. In der CI rechnet er immer.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisedClips, readChanges, readProfile } from "../../../assets-src/kit/import/delivery.ts";
import { formatIssue } from "../../../src/world/issues.ts";
import { staleImport } from "../../figuren/stale.ts";
import { ROOT } from "../../lib/alias.mjs";
import { openSources } from "../../lib/sources.mjs";
import { openStore } from "../../lib/store.mjs";
import { checkFigure } from "../figureRules.ts";
import { remembered } from "../remember.mjs";
import { readFigure, stockErrors } from "../stockFiles.mjs";

const LOOK = "world3d/figurenlook/stufen.json", CODE = [fileURLToPath(import.meta.url)];
const toJson = (bytes) => JSON.parse(bytes.toString("utf8"));

/** Alles, was über eine Figur auf der Platte steht. Geliefert ist, was einen Steckbrief hat. `inhalt/` allein sagt es nicht, das darf auch eine eigene Figur haben. */
export function figureFiles(root, id) {
  const profile = path.join(root, `assets-src/${id}/quelle/steckbrief.json`), delivered = fs.existsSync(profile);
  return {
    delivered,
    spec: path.join(root, `world3d/figuren/${id}.json`), glb: path.join(root, `assets-out/${id}.glb`), profile,
    animations: path.join(root, delivered ? `assets-src/${id}/inhalt/animations.json` : `content3d/characters/${id}/animations.json`),
    byHand: path.join(root, `assets-src/${id}/anpassung.json`),
    drawing: path.join(ROOT, `../demo/characters/${id}/character.svg`),
  };
}

function measure(data, { delivered, glb, profile, animations, byHand, drawing }, { bytes }) {
  const promised = delivered ? promisedClips(readProfile(bytes(profile))) : undefined, svg = data.silhouette ? bytes(drawing).toString("utf8") : "";
  return checkFigure(bytes(glb), data, toJson(bytes(animations)), { delivered, promised, changes: readChanges(bytes(byHand)), svg });
}

async function checkOne(root, file, { sources, store }) {
  const { data, issues } = readFigure(`world3d/figuren/${file}`, toJson(sources.bytes(path.join(root, "world3d/figuren", file))));
  if (!data) return { errors: issues.map(formatIssue), warnings: [] };
  const { id } = data, { delivered, ...files } = figureFiles(root, id);
  const named = (list) => list.map((text) => `${id}: ${text}`);
  // Der Vergleich mit der Quelle ist billig und läuft jedes Mal, gemerkt wird nur die Vermessung.
  const stale = delivered ? named(await staleImport(root, id, data.reach)) : [];
  if (!sources.bytes(files.glb)) return { errors: stale, warnings: named(["Asset ist noch nicht gebaut"]) };
  // Fehlen die Kerndaten einer gelieferten Figur, hat figure.import-stale das schon gemeldet.
  if (delivered && !sources.bytes(files.animations)) return { errors: stale, warnings: [] };
  const found = await remembered({ kind: "figuren", id, code: CODE, data: Object.values(files), sources, store }, () => measure(data, { delivered, ...files }, sources));
  return { errors: [...stale, ...named(found.errors)], warnings: named(found.warnings), info: `${id}: ${found.unchanged ? "unverändert, " : ""}${found.info}` };
}

export default {
  name: "figuren", order: 60,
  async run({ root, store = openStore() }) {
    const dir = path.join(root, "world3d/figuren"), sources = openSources(), found = [{ errors: stockErrors({ [LOOK]: toJson(sources.bytes(path.join(root, LOOK))) }), warnings: [] }];
    for (const file of fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : []) found.push(await checkOne(root, file, { sources, store }));
    return { errors: found.flatMap((f) => f.errors), warnings: found.flatMap((f) => f.warnings), info: found.flatMap((f) => f.info ?? []).join(" | ") };
  },
};
