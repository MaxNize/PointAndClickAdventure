// Honor im neuen Stil, nach Dominaes Muster (docs/figuren-neuer-stil.md). Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung (quelle/).
import type { AnimationClip } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { limitFor, type Detail } from "../kit/figur/limits.ts";
import { smooth } from "../kit/figur/shape.ts";
import { smileClips, withSmile } from "../kit/figur/smile.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { withBooks } from "./carry.ts";
import { PLAN } from "./density.ts";
import { withFreeHand } from "./freehand.ts";
import { creaseAt } from "./legs.ts";
import { freshParts } from "./parts.ts";
import { withShoulder } from "./shoulder.ts";

const SOUL = "#8fa3c7", ID = "honor-plumbum-mitschueler";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-schulbank" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut"], stoff: "hand-schulbank" },
  { name: "weste", material: "figur-stoff", dark: "figur", parts: ["weste", "futter", "leiste", "spange"], stoff: "schultuch-schulbank" },
  { name: "hose", material: "figur-stoff", dark: "figur", parts: ["hose"], stoff: "hosentuch-schulbank" },
  { name: "hemd", material: "figur-stoff", dark: "figur-hell", parts: ["aermel", "hemdbrust", "kragen", "manschette", "hemdknopf", "plakettenfeld", "seiten", "seiten2", "schild", "schild2"], stoff: "hemdleinen-schulbank" },
  { name: "krawatte", material: "figur-stoff", dark: "figur-hell", parts: ["krawatte", "krawattenband"], stoff: "krawatte-schulbank" },
  { name: "flicken", material: "figur-stoff", dark: "figur-hell", parts: ["flicken", "stiche"], stoff: "flicken-schulbank" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle", "senkel", "oesen", "leder"], stoff: "leder-schulbank" },
  { name: "buecher", material: "figur-stoff", dark: "figur", parts: ["einband", "einband2", "leseband"], stoff: "buchleinen-schulbank" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["messing", "spangenschnalle", "schnalle", "fassung", "plakettenrahmen", "plakette"], stoff: "messing-schulbank" },
  { name: "brille-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, color: SOUL, own: true, castShadow: false, parts: ["brillenrand"] },
  { name: "punkte-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, color: SOUL, own: true, glow: 0.35, castShadow: false, parts: ["punkte"] },
];
const GLOWS = ["brillenrand", "punkte"];
/** In diesen Clips lächelt er mit den Augen: noch in keinem */
const SMILES: readonly string[] = [];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes);
const source = withShoulder(withFreeHand(withBooks(withSmile(plan.source)))), parts = freshParts(source), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = smileClips(source.clips, source, SMILES);
for (const name of ["haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, parts: net.parts.filter((name) => parts.has(name)), ...(net.parts.includes("gesicht") ? {} : { castShadow: false }), ...(net.darkOnly ? { color: SOUL } : {}) }));
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), open = occlusion({ parts }, free);
/** Wo eine Haarspitze in der Strähne darunter steckt, wäre sie sonst ein schwarzer Fleck. Tiefer als so dunkel wird das Haar nicht. */
const HAIR_DARKEST = 0.66;
/** Unter dem Westensaum liegt die Leiste im Schatten: Dort fängt das Tuch auch im Schritt kein Streiflicht */
const shaded = (x: number, y: number): number => (1 - 0.7 * smooth(0.795, 0.862, y) * smooth(0.066, 0.03, Math.abs(x))) * /* Der matte Schimmer endet am Oberschenkel, vom Schritt aufwärts bleibt das Tuch vorn und hinten stumpf */ (1 - 0.5 * smooth(0.66, 0.815, y) * smooth(0.1, 0.08, Math.abs(x)));
/** Außen am Oberschenkel schwingen Hand und Bücher vorbei. Ihr Schatten aus dem Stand bleibt nicht als Fleck im Tuch */
const swept = (x: number, y: number): number => 0.86 * smooth(0.05, 0.066, Math.abs(x)) * smooth(0.6, 0.65, y) * smooth(0.89, 0.86, y);
/** In den engen Tälern der Falten kommt weniger Licht an */
const valley = (x: number, y: number, z: number): number => 1 - 0.4 * smooth(0.0002, 0.0034, -creaseAt(x, y, z)) * smooth(0.79, 0.68, y);
/** Unter der Achsel des Arms, der winkt, verdeckt der hängende Arm das Tuch. Zu sehen ist es nur, wenn er ihn hebt, und dann liegt es offen */
const ARMPIT = 0.66;
const bared = (x: number, y: number, z: number): number => (x > 0 ? ARMPIT * smooth(0.042, 0.022, Math.abs(z)) * smooth(0.004, -0.008, x - 0.068 - (1.165 - y) * 0.16) * smooth(1.04, 1.09, y) * smooth(1.18, 1.16, y) : 0);
/** Eingebackenes Licht je Teil: aus dem, was die Strahlen fanden, wird, was man sehen soll */
const LIGHT: Readonly<Record<string, (light: number, x: number, y: number, z: number) => number>> = {
  haar: (light) => Math.max(HAIR_DARKEST, light),
  aermel: (light, x, y, z) => Math.max(light, bared(x, y, z)),
  hose: (light, x, y, z) => Math.max(light, swept(x, y), y < 0.6 ? 0.62 : 0) * shaded(x, y) * valley(x, y, z),
};
const shade: typeof open = (own) => {
  const { part, keep } = own, light = open(own), seen = LIGHT[part.name];
  return seen ? light.map((v, i) => { const [x, y, z] = part.position.subarray(keep[i]! * 3, keep[i]! * 3 + 3) as unknown as [number, number, number]; return seen(v, x, y, z); }) : light;
};
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
let clips: AnimationClip[] = [];
export default defineAsset({
  id: ID,
  budget: { triangles: limitFor(PLAN.role), size: [0.27, 1.52, 0.26] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts("normal");
    counted(PLAN, slims.values(), "normal");
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-schulbank" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
