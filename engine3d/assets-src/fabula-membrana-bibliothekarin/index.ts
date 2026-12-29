// Fabula im neuen Stil, nach Reginas Muster (docs/figuren-neuer-stil.md). Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung
// (quelle/). Neu gebaut sind Haar mit Dutt, Cape aus Strick, Rock, Kragen, Manschetten, Buch und Feder, feiner geformt Oberteil, Ärmel und Hände.
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { limitFor, type Detail } from "../kit/figur/limits.ts";
import { smileClips, withSmile } from "../kit/figur/smile.ts";
import { withWrap } from "../kit/figur/wrap.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { CAPE } from "./cape.ts";
import { PLAN } from "./density.ts";
import { withReadingHand } from "./lesehand.ts";
import { freshParts } from "./parts.ts";

const SOUL = "#e8d3a2", ID = "fabula-membrana-bibliothekarin";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-creme" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut"], stoff: "hand-creme" },
  { name: "tuch", material: "figur-stoff", dark: "figur", parts: ["oberteil", "aermel", "rock", "rockfutter"], stoff: "tuch-creme" },
  { name: "strick", material: "figur-stoff", dark: "figur", parts: ["cape", "zopf", "futter"], stoff: "strick-creme" },
  { name: "leinen", material: "figur-stoff", dark: "figur-hell", parts: ["kragen", "manschette"], stoff: "leinen-creme" },
  { name: "garn", material: "figur-stoff", dark: "figur-hell", parts: ["saum", "capesaum", "guertel"], stoff: "garn-creme" },
  { name: "strumpf", material: "figur-stoff", dark: "figur", parts: ["strumpf"], stoff: "strumpf" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle", "einband", "dunkel"], stoff: "leder-creme" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["messing", "plakette", "plakettenfeld"], stoff: "messing-creme" },
  { name: "seiten-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.55, color: SOUL, own: true, parts: ["papier"] },
  { name: "feder-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.28, color: SOUL, own: true, castShadow: false, parts: ["feder"] },
  { name: "kiel-leuchtend", material: "figur-stoff", dark: FIGURE_GLOW, darkGlow: 0.85, color: SOUL, own: true, castShadow: false, parts: ["kiel"] },
  { name: "brille-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, darkGlow: 0.5, color: SOUL, own: true, castShadow: false, parts: ["brillenrand"] },
];
const GLOWS = ["papier", "feder", "kiel", "brillenrand"];
/** In diesen Clips lächelt sie mit den Augen */
const SMILES = ["winken", "geschichte-erzaehlen"];

/** Diese Clips laufen in Schleife */
const LOOPS = new Set(["idle", "talk", "walk"]);

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes);
const drawn = withSmile(plan.source), parts = freshParts(drawn), source = withReadingHand(drawn, parts.get("haut")!, LOOPS), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = smileClips(withWrap(source, parts, CAPE), source, SMILES);
for (const name of ["oberteil", "aermel", "schuh", "haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), ...(net.darkOnly ? { color: SOUL } : {}) }));
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), shade = occlusion({ parts }, free);
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
export default defineAsset({
  id: ID,
  budget: { triangles: limitFor(PLAN.role), size: [0.45, 1.6, 0.32] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts("normal");
    counted(PLAN, slims.values(), "normal");
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-creme" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
