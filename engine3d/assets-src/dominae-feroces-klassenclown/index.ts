// Dominae im neuen Stil, nach Reginas Muster (docs/figuren-neuer-stil.md). Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung
// (quelle/). Neu gebaut sind Haar, Jacke, Hemd, Halstuch, Flicken und Stiefel, feiner geformt Hose, Hände und Gesicht.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { limitFor, type Detail } from "../kit/figur/limits.ts";
import { smileClips, withSmile } from "../kit/figur/smile.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { PLAN } from "./density.ts";
import { withHipHand } from "./huefthand.ts";
import { withFreeHands } from "./jubelarme.ts";
import { freshParts } from "./parts.ts";

const SOUL = "#ff9fb0", ID = "dominae-feroces-klassenclown";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-feuer" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut", "unterarm"], stoff: "hand-warm" },
  { name: "jacke", material: "figur-stoff", dark: "figur", parts: ["jacke", "aermel", "futter"], stoff: "jacke-petrol" },
  { name: "aermel-rost", material: "figur-stoff", dark: "figur", parts: ["aermel2"], stoff: "strick-rost" },
  { name: "hose", material: "figur-stoff", dark: "figur", parts: ["hose"], stoff: "hose-pflaume" },
  { name: "hemd", material: "figur-stoff", dark: "figur-hell", parts: ["hemd", "papier", "senkel"], stoff: "hemd-warm" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle", "leder"], stoff: "leder-rost" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["messing", "plakette"], stoff: "messing-matt" },
  { name: "flicken-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.05, color: SOUL, own: true, parts: ["flicken", "flicken2", "buendchen"] },
  { name: "tuch-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.13, color: SOUL, own: true, parts: ["tuch"] },
  { name: "stiche-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.7, color: SOUL, own: true, castShadow: false, parts: ["stiche", "naht", "tuchkante"] },
  { name: "stern-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, color: SOUL, own: true, glow: 0.35, castShadow: false, parts: ["spassstern"] },
];
const GLOWS = ["stiche", "naht", "tuchkante", "spassstern"];
/** In diesen Clips lächelt er mit den Augen */
const SMILES = ["winken", "jubeln"];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes);
const drawn = withSmile(plan.source), parts = freshParts(drawn), source = withHipHand(withFreeHands(drawn), parts.get("haut")!, [parts.get("jacke")!, parts.get("flicken2")!]), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = smileClips(source.clips, source, SMILES);
for (const name of ["hose", "haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), ...(net.darkOnly ? { color: SOUL } : {}) }));
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), shade = occlusion({ parts }, free);
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
export default defineAsset({
  id: ID,
  budget: { triangles: limitFor(PLAN.role), size: [0.39, 1.66, 0.31] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts("normal");
    counted(PLAN, slims.values(), "normal");
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-warm" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
