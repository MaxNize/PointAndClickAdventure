// Prüfer im neuen Stil. Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung (quelle/), neu gebaut sind Talar, Hemd, Schärpe,
// Hut, Haar, Brille, Hose, Schuhe und Klemmbrett. Aufbau nach Reginas Muster: docs/figuren-neuer-stil.md.
import type { AnimationClip, BufferAttribute, BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { addData, clearGlass } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { fineOf, limitFor, type Detail } from "../kit/figur/limits.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion, type Kept } from "../kit/import/occlusion.ts";
import { withUv } from "../kit/import/uv.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { PLAN } from "./density.ts";
import { withHold } from "./hold.ts";
import { freshParts } from "./parts.ts";

const SOUL = "#8fd0d0", ID = "statist-pruefer";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "talar", material: "figur-stoff", dark: "figur", parts: ["robe"], stoff: "tuch-pruefer" },
  { name: "futter", material: "figur-stoff", dark: "figur", parts: ["futter"], stoff: "futter-pruefer" },
  { name: "schaerpe", material: "figur-stoff", dark: "figur-hell", parts: ["schaerpe", "aufschlag", "hutband"], stoff: "schaerpe-pruefer" },
  { name: "hemd", material: "figur-stoff", dark: "figur-hell", parts: ["hemd", "manschette"], stoff: "hemd-pruefer" },
  { name: "filz", material: "figur-stoff", dark: "figur", parts: ["hut", "hose"], stoff: "filz-pruefer" },
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar"], stoff: "haar-pruefer" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut"], stoff: "hand-pruefer" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle", "holz", "schrift"], stoff: "leder-pruefer" },
  { name: "papier", material: "figur-stoff", dark: "figur-hell", parts: ["papier", "feder"], stoff: "papier-pruefer" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["fassung", "klemme", "hemdknopf", "plakette"], stoff: "metall-pruefer" },
  { name: "glas", material: "glas", dark: "glas", castShadow: false, parts: ["glaeser"] },
  { name: "merkmal-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, darkGlow: 0.62, color: SOUL, own: true, glow: 0.35, castShadow: false, parts: ["zeichen", "paspel"] },
];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const plan = await planFigure(delivery, changes), source = plan.source, parts = freshParts(source), /* vor `bindFigure`: danach hängt das Skelett an der neuen Figur */ moved = withHold(source);
for (const name of ["haut"]) parts.set(name, withUv(parts.get(name)!, "cloth"));
const kept: Look[] = plan.nets.map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), parts: net.parts.filter((n) => parts.has(n) && !NETS.some((own) => own.parts.includes(n))) })).filter((net) => net.parts.length);
/** Leuchtendes und Glas werfen keinen Schatten und bekommen keinen. */
const GLOWS = ["zeichen", "paspel", "glaeser"];
const free = new Set([...GLOWS, ...plan.nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), open = occlusion({ parts }, free);
const FOREARMS = new Set(source.bones.flatMap((b, i) => (/^(forearm|hand)_[lr]$/.test(b.name) ? [i] : [])));
/** Teile, die am Unterarm hängen, und so viel vom Himmel nimmt ihnen dort der Körper */
const ON_ARM = new Set(["robe", "aufschlag", "manschette"]), UNDER_HEAD = 0.34;
/**
 * Verdeckung gerechnet in der Bindehaltung: Dort hängen die Arme frei. Im Spiel hält er sie fast immer waagerecht vor sich, unter
 * Kopf, Hut und Brust. Ohne diesen Abzug lägen die Unterarme im vollen Licht von oben und sähen neben dem Talar wie ein anderer Stoff aus.
 */
const shade = (s: Kept): Float32Array => {
  const out = open(s), { joint, weight, name } = s.part;
  if (ON_ARM.has(name)) s.keep.forEach((v, i) => { let bent = 0; for (let k = v * 4; k < v * 4 + 4; k++) if (FOREARMS.has(joint[k]!)) bent += weight[k]!; out[i]! *= 1 - UNDER_HEAD * bent; });
  return out;
};
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
/** Brillenglas direkt vor dem dunklen Gesicht: ohne jeden Staub. Das Licht des Raums spiegelt sich nur im geschliffenen Rand, sonst sähe man graue Scheiben. */
function spotless(g: BufferGeometry): void { clearGlass(g); const { color, uv1 } = g.attributes as { color: BufferAttribute; uv1: BufferAttribute }; for (let i = 0; i < color.count; i++) color.setXYZW(i, 0.05 + 0.95 * uv1.getX(i), 0, 0, 0.5); }
let clips: AnimationClip[] = [];
const examiner = (detail: Detail) => defineAsset({
  id: detail === "fein" ? fineOf(ID) : ID,
  budget: { triangles: limitFor(PLAN.role, detail), size: [0.45, 1.79, 0.27] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts(detail);
    counted(PLAN, slims.values(), detail);
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); if (net.material === "glas") spotless(geometry); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-pruefer" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08);
    clips = moved;
    return figure;
  },
  clips: () => clips,
});
export default examiner("normal");
