// Regina im neuen Stil, Muster für jede gelieferte Figur. Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung (quelle/). Neu
// gebaut sind Haar, Kranz, Umhang, Rock, Beine, Stiefel und Kleinteile, feiner geformt Hemd, Mieder und Hände.
// Was die nächste Figur hier ersetzt und was sie weglässt (`withLamp`, `withWrap`), steht in docs/figuren-neuer-stil.md.
// Die feine Fassung ist ein eigenes Asset (../regina-aurum-zimmerpartnerin-fein/index.ts), gebaut wird auch sie hier.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { withHairChains } from "../kit/figur/hairFall.ts";
import { fineOf, limitFor, type Detail } from "../kit/figur/limits.ts";
import { smileClips, withSmile } from "../kit/figur/smile.ts";
import { withWrap } from "../kit/figur/wrap.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { CAPE } from "./capeMotion.ts";
import { withLamp } from "./loeschen.ts";
import { PLAN } from "./density.ts";
import { CHAINS } from "./hair.ts";
import { freshParts } from "./parts.ts";

const SOUL = "#dfe6f0", ID = "regina-aurum-zimmerpartnerin";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Vorlage. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar", "kranz"], stoff: "haar-silber" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut"], stoff: "hand-kuehl" },
  { name: "tuch", material: "figur-stoff", dark: "figur", parts: ["cape", "mieder", "rock", "rockfutter"], stoff: "tuch-blau" },
  { name: "bluse", material: "figur-stoff", dark: "figur-hell", parts: ["hemd"], stoff: "bluse-kuehl" },
  { name: "silbersaum", material: "figur-stoff", dark: "figur-hell", parts: ["borte", "saum"], stoff: "silbersaum" },
  { name: "seide", material: "figur-stoff", dark: "figur-hell", parts: ["futter", "schaerpe", "schleife"], stoff: "seide-silber" },
  { name: "strumpf", material: "figur-stoff", dark: "figur-hell", parts: ["strumpf", "bund"], stoff: "strumpf-kuehl" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["stiefel", "sohle"], stoff: "leder-kuehl" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["silber", "knopf", "knoepfe", "plakettenrand", "plakette"], stoff: "silber" },
  { name: "borte-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.85, color: SOUL, own: true, parts: ["capesaum"] },
  { name: "sterne-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, color: SOUL, own: true, glow: 0.35, castShadow: false, parts: ["sternsilber"] },
];
const GLOWS = ["capesaum", "sternsilber"];
/** In diesen Clips lächelt sie mit den Augen. Nicht in `lampe-loeschen`: Dort schließt sie sie nur. */
const SMILES = ["winken", "jubeln"];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes, withLamp);
const source = withHairChains(withSmile(plan.source), CHAINS), parts = freshParts(source), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = smileClips(withWrap(source, parts, CAPE), source, SMILES);
for (const name of ["hemd", "mieder", "haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), parts: net.parts.filter((n) => parts.has(n) && !NETS.some((own) => own.parts.includes(n))) }));
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), shade = occlusion({ parts }, free);
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
export const regina = (detail: Detail) => defineAsset({
  id: detail === "fein" ? fineOf(ID) : ID,
  budget: { triangles: limitFor(PLAN.role, detail), size: [0.45, 1.58, 0.32] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts(detail);
    counted(PLAN, slims.values(), detail);
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-kuehl" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
export default regina("normal");
