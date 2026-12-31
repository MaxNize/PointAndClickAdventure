// Iuvare im neuen Stil, nach Dominaes Muster (docs/figuren-neuer-stil.md). Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung (quelle/).
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData, clearGlass } from "../kit/figur/data.ts";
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
import { foldLight, seamLight } from "./folds.ts";
import { withFreeHand } from "./freehand.ts";
import { freshParts } from "./parts.ts";
import { withPocketHand } from "./pockethand.ts";
import { pocketLight } from "./pocketlight.ts";
import { withShoulder } from "./shoulder.ts";

const SOUL = "#d6f5ea", ID = "iuvare-sal-professor-alchemie";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-kreide" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut", "unterarm"], stoff: "hand-kreide" },
  { name: "kittel", material: "figur-stoff", dark: "figur", parts: ["mantel", "revers", "tasche", "aermel", "umschlag"], stoff: "kittelleinen-kreide" },
  { name: "futter", material: "figur-stoff", dark: "figur", parts: ["innen", "taschenfutter"], stoff: "futter-kreide" },
  { name: "weste", material: "figur-stoff", dark: "figur", parts: ["weste"], stoff: "westentuch-kreide" },
  { name: "hemd", material: "figur-stoff", dark: "figur-hell", parts: ["hemd", "papier", "plakette"], stoff: "hemd-kreide" },
  { name: "halstuch", material: "figur-stoff", dark: "figur-hell", parts: ["schal"], stoff: "halstuch-kreide" },
  { name: "hose", material: "figur-stoff", dark: "figur", parts: ["hose"], stoff: "hosentuch-kreide" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle", "leder"], stoff: "leder-kreide" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["messing"], stoff: "messing-kreide" },
  { name: "straehne-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, color: SOUL, own: true, castShadow: false, parts: ["salz"] },
  { name: "salz-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, color: SOUL, own: true, glow: 0.35, castShadow: false, parts: ["salzkristall"] },
  { name: "glas", material: "glas", dark: "glas", castShadow: false, parts: ["glas"] },
];
const GLOWS = ["salz", "salzkristall", "glas"];
/** In diesen Clips lächelt er mit den Augen */
const SMILES = ["daumen-hoch", "winken"];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes);
const source = withShoulder(withFreeHand(withPocketHand(withSmile(plan.source)))), parts = freshParts(source), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = smileClips(source.clips, source, SMILES);
for (const name of ["haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, parts: net.parts.filter((name) => parts.has(name)), ...(net.parts.includes("gesicht") ? {} : { castShadow: false }), ...(net.darkOnly ? { color: SOUL } : {}) }));
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), open = occlusion({ parts }, free), standing = pocketLight(source, parts, free);
/** Wo eine Haarspitze in der Strähne darunter steckt, wäre sie sonst ein schwarzer Fleck. Tiefer als so dunkel wird das Haar nicht. */
const HAIR_DARKEST = 0.62;
/** Täler der Falten liegen tiefer im Schatten, als Strahlen allein es zeigen */
const folds = new Map([...parts.values()].flatMap((part) => { const light = foldLight(part); return light ? [[part.name, light] as const] : []; }));
const shadeOf = (measure: typeof open): typeof open => (own) => { const light = measure(own), fold = folds.get(own.part.name); return own.part.name === "haar" ? light.map((v) => Math.max(HAIR_DARKEST, v)) : fold ? light.map((v, i) => seamLight(own.part, own.keep[i]!, v * fold[own.keep[i]!]!)) : light; };
/** Gekürzt wird nach der Verdeckung der Ruheform, gemalt nach der im Stand */
const shade = shadeOf(open), painted = shadeOf((own) => standing(own, open(own)));
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
export default defineAsset({
  id: ID,
  budget: { triangles: limitFor(PLAN.role), size: [0.46, 1.75, 0.3] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts("normal");
    counted(PLAN, slims.values(), "normal");
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, painted); addData(geometry, own); if (net.material === "glas") clearGlass(geometry); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-kreide" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
