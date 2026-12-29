// Figuren nach Vertrag: Gelenke, Clips mit Länge, Schrittlänge, Fußgleiten, Breite in Ruhe, Umriss gegen das SVG.
// Geprüft wird jede Datei in world3d/figuren/, dazu die gelieferten Figuren eines Kapitels (tools/figuren/specFile.ts). Die Assets sind da schon gebaut (Schritt `assets`).
// Hat sich an einer Figur und an der Prüfung nichts geändert, nennt der Schritt das gemerkte grüne Ergebnis. In der CI rechnet er immer.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisedClips, readChanges, readProfile } from "../../../assets-src/kit/import/delivery.ts";
import { formatIssue } from "../../../src/world/issues.ts";
import { checkedSpecs, isDelivered, specFile } from "../../figuren/specFile.ts";
import { staleImport } from "../../figuren/stale.ts";
import { ROOT } from "../../lib/alias.mjs";
import { openSources } from "../../lib/sources.mjs";
import { openStore } from "../../lib/store.mjs";
import { fineOf, normalOf } from "../../../assets-src/kit/figur/limits.ts";
import { checkVersions } from "../figureVersions.ts";
import { remembered } from "../remember.mjs";
import { readFigure, stockErrors } from "../stockFiles.mjs";

const LOOK = "world3d/figurenlook/stufen.json", CODE = [fileURLToPath(import.meta.url)];
const toJson = (bytes) => JSON.parse(bytes.toString("utf8"));

/** Alles, was über eine Figur auf der Platte steht. `spec`: ihre Angaben, ab `root` */
export function figureFiles(root, id, spec = specFile(root, id)) {
  const profile = path.join(root, `assets-src/${id}/quelle/steckbrief.json`), delivered = isDelivered(root, id);
  return {
    delivered,
    spec: path.join(root, spec), glb: path.join(root, `assets-out/${id}.glb`), profile,
    fineSource: path.join(root, `assets-src/${fineOf(id)}/index.ts`), fineGlb: path.join(root, `assets-out/${fineOf(id)}.glb`),
    animations: path.join(root, delivered ? `assets-src/${id}/inhalt/animations.json` : `content3d/characters/${id}/animations.json`),
    byHand: path.join(root, `assets-src/${id}/anpassung.json`),
    drawing: path.join(ROOT, `../demo/characters/${id}/character.svg`),
  };
}

function measure(data, { delivered, glb, fineSource, fineGlb, profile, animations, byHand, drawing }, { bytes }) {
  const promised = delivered ? promisedClips(readProfile(bytes(profile))) : undefined, svg = data.silhouette ? bytes(drawing).toString("utf8") : "";
  // Ohne Quelle ist eine feine GLB übrig geblieben und zählt nicht
  return checkVersions({ normal: bytes(glb), fine: bytes(fineSource) && bytes(fineGlb) }, data, toJson(bytes(animations)), { delivered, promised, changes: readChanges(bytes(byHand)), svg });
}

async function checkOne(root, file, { sources, store }) {
  const { data, issues } = readFigure(file, toJson(sources.bytes(path.join(root, file))));
  if (!data) return { errors: issues.map(formatIssue), warnings: [] };
  const { id } = data, { delivered, ...files } = figureFiles(root, id, file);
  const named = (list) => list.map((text) => `${id}: ${text}`);
  // Der Vergleich mit der Quelle ist billig und läuft jedes Mal, gemerkt wird nur die Vermessung.
  const stale = delivered ? named(await staleImport(root, id, data.reach)) : [];
  if (!sources.bytes(files.glb)) return { errors: stale, warnings: named(["Asset ist noch nicht gebaut"]) };
  // Fehlen die Kerndaten einer gelieferten Figur, hat figure.import-stale das schon gemeldet.
  if (delivered && !sources.bytes(files.animations)) return { errors: stale, warnings: [] };
  const fine = Boolean(sources.bytes(files.fineSource)), unbuilt = fine && !sources.bytes(files.fineGlb) ? named(["feine Fassung ist noch nicht gebaut"]) : [];
  const found = await remembered({ kind: "figuren", id, code: CODE, data: Object.values(files), sources, store }, () => measure(data, { delivered, ...files }, sources));
  return { errors: [...stale, ...named(found.errors)], warnings: [...unbuilt, ...named(found.warnings)], single: fine ? [] : [id], info: `${id}: ${found.unchanged ? "unverändert, " : ""}${found.info}` };
}

/** Ordner `<id>-fein`, zu denen es keine Figur gibt. Die Endung ist vergeben, auch für andere Assets. */
function orphans(root) {
  const dir = path.join(root, "assets-src"), ids = fs.existsSync(dir) ? fs.readdirSync(dir).map(normalOf).filter(Boolean) : [];
  return ids.filter((id) => !fs.existsSync(path.join(root, specFile(root, id)))).map((id) => `figure.fine-mismatch: assets-src/${fineOf(id)}: Eine Figur „${id}“ gibt es nicht`);
}

export default {
  name: "figuren", order: 60,
  /** `pick` wählt aus, welche Figuren dieser Lauf vermisst. Die CI verteilt sie so auf mehrere Jobs (tools/ci/engine3d.mjs). */
  async run({ root, store = openStore(), pick = (specs) => specs }) {
    const sources = openSources(), found = [{ errors: [...stockErrors({ [LOOK]: toJson(sources.bytes(path.join(root, LOOK))) }), ...orphans(root)], warnings: [] }];
    for (const file of pick(checkedSpecs(root))) found.push(await checkOne(root, file, { sources, store }));
    // Nur zu wissen: Eine Fassung genügt, die normale gilt dann in beiden Einstellungen
    const single = found.flatMap((f) => f.single ?? []), info = [...found.flatMap((f) => f.info ?? []), ...(single.length ? [`figure.fine-missing: ohne feine Fassung: ${single.join(", ")}`] : [])];
    return { errors: found.flatMap((f) => f.errors), warnings: found.flatMap((f) => f.warnings), info: info.join(" | ") };
  },
};
