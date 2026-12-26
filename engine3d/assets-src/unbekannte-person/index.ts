// Unbekannte Person im neuen Stil: die eine Silhouette für alle, die Vita noch nicht kennt. Entwurf, Skelett, Maße und Bewegungen sind die
// der Lieferung (quelle/), neu gebaut sind Mantel, Kapuze, Haar, Hose, Schuhe und Abzeichen. Aufbau nach Reginas Muster:
// docs/figuren-neuer-stil.md.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { fineOf, limitFor, type Detail } from "../kit/figur/limits.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { PLAN } from "./density.ts";
import { hanging } from "./hang.ts";
import { freshParts } from "./parts.ts";
import { softShade } from "./shade.ts";

const ID = "unbekannte-person", /** Das Teil, das später die Farbe dessen trägt, für den die Silhouette steht (anpassung.json) */ SIGN = "material";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Das Gesicht und das Abzeichen `material` bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "mantel", material: "figur-stoff", dark: "figur", parts: ["mantel"], stoff: "tuch-unbekannt" },
  { name: "futter", material: "figur-stoff", dark: "figur", parts: ["innen"], stoff: "futter-unbekannt" },
  { name: "hose", material: "figur-stoff", dark: "figur", parts: ["hose"], stoff: "hose-unbekannt" },
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-unbekannt" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut"], stoff: "hand-unbekannt" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle"], stoff: "leder-unbekannt" },
  { name: "fassung", material: "figur-glanz", dark: "figur-hell", parts: ["fassung"], stoff: "fassung-unbekannt" },
];
const KEPT: Readonly<Record<string, string>> = { gesicht: "haut-unbekannt" };

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes), source = plan.source, parts = freshParts(source), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = hanging(source);
parts.set("haut", withUv(parts.get("haut")!, "cloth"));
const kept: Look[] = plan.nets.map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), parts: net.parts.filter((n) => parts.has(n) && !NETS.some((own) => own.parts.includes(n))) })).filter((net) => net.parts.length);
if (!kept.some((net) => net.name === SIGN)) throw new Error(`figure.part-unknown: Das Netz „${SIGN}“ fehlt. Es bekommt später die Farbe der Person`);
/** Leuchtendes wirft keinen Schatten und bekommt keinen. */
const shade = softShade(occlusion({ parts }, new Set([SIGN])));
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
const stranger = (detail: Detail) => defineAsset({
  id: detail === "fein" ? fineOf(ID) : ID,
  budget: { triangles: limitFor(PLAN.role, detail), size: [0.42, 1.63, 0.31] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts(detail);
    counted(PLAN, slims.values(), detail);
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? KEPT[o.name]; if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
export default stranger("normal");
