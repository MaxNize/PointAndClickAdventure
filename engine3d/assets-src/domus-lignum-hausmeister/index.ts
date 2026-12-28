// Der Hausmeister im neuen Stil (docs/figuren-neuer-stil.md). Entwurf, Skelett, Maße und Bewegungen sind die der Lieferung (quelle/), der
// Mopp mit seinen Ketten und Clips kommt weiter aus mopp.ts. Neu gebaut sind Kleidung, Schürze, Haar, Bart, Hände, Schuhe und Kleinteile.
// Ein Ziel mit Lächeln der Augen (kit/figur/smile.ts) hat er nicht: Der Schritt entfällt hier.
import { defineAsset } from "../kit/index.ts";
import { addData } from "../kit/figur/data.ts";
import { counted, thinned } from "../kit/figur/density.ts";
import { fineOf, limitFor, type Detail } from "../kit/figur/limits.ts";
import { assemble } from "../kit/import/assemble.ts";
import { addAnchors, bindFigure, type NetLook } from "../kit/import/bind.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { occlusion, type Kept } from "../kit/import/occlusion.ts";
import { FIGURE_GLOW } from "../../src/materials/names.ts";
import { mix, smooth } from "../kit/figur/shape.ts";
import { PLAN } from "./density.ts";
import { hollows } from "./hollow.ts";
import { withMop } from "./mopp.ts";
import { freshParts } from "./parts.ts";

/** Leuchtfarbe. Sie steht nur hier und als `soul` in world3d/figuren/domus-lignum-hausmeister.json. */
const SOUL = "#f2b632", ID = "domus-lignum-hausmeister";
type Look = NetLook & { parts: readonly string[]; stoff?: string };
/** Neue Netze: je Stofffamilie eines. Züge im Gesicht und Augen bleiben die Netze der Lieferung. */
const NETS: readonly Look[] = [
  { name: "haar", material: "figur-haar", dark: "figur", parts: ["haar", "bart"], stoff: "haar-domus" },
  { name: "haut", material: "figur-haut", dark: "figur", parts: ["haut", "unterarm"], stoff: "hand-domus" },
  { name: "hemd", material: "figur-stoff", dark: "figur-hell", parts: ["hemd"], stoff: "hemd-domus" },
  { name: "weste", material: "figur-stoff", dark: "figur", parts: ["weste"], stoff: "weste-domus" },
  { name: "schuerze", material: "figur-stoff", dark: "figur", parts: ["schoss", "tasche", "schossfutter", "latz", "band", "schlaufe"], stoff: "schuerze-domus" },
  { name: "hose", material: "figur-stoff", dark: "figur", parts: ["hose"], stoff: "arbeitstuch-domus" },
  { name: "leder", material: "figur-leder", dark: "figur", parts: ["schuh", "sohle"], stoff: "leder-domus" },
  { name: "garn", material: "figur-stoff", dark: "figur-hell", parts: ["mopp-fransen", "senkel"], stoff: "garn-domus" },
  { name: "holz", material: "figur-leder", dark: "figur-hell", parts: ["holz", "knoepfe"], stoff: "holz-domus" },
  { name: "metall", material: "figur-glanz", dark: "figur-hell", parts: ["mopp-klemme", "eisen", "oesen", "messing", "plakette"], stoff: "eisen-domus" },
  { name: "schluessel-leuchtend", material: "figur-glanz", dark: FIGURE_GLOW, darkGlow: 0.6, color: SOUL, own: true, glow: 0.25, castShadow: false, parts: ["schluessel"] },
];

const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const { source, nets, anchors } = await planFigure(delivery, changes, withMop), parts = freshParts(source);
const kept: Look[] = nets.filter((net) => net.material === "figur-gesicht" || net.darkOnly || net.parts.includes("glanz")).map((net) => ({ ...net, ...(net.unshaded ? { castShadow: false } : {}), parts: net.parts.filter((n) => parts.has(n)) }));
/** Der Stiel steht in der Bindehaltung mitten im Unterarm. Er bekäme dort Schatten, die es in keiner Bewegung gibt, und gäbe sie weiter. */
const free = new Set(["schluessel", "holz", ...nets.filter((net) => net.unshaded).flatMap((net) => net.parts)]), full = occlusion({ parts }, free);
/** Was flach auf der Schürze liegt, verdeckt die Punkte darunter ganz. Reicht ein Dreieck von dort ins Freie, stünde daneben ein schwarzer Fleck. Die Hände hängen nur in der Bindehaltung so dicht an ihrem Rand. */
const laid = new Set(["tasche", "band", "schlaufe", "schluessel", "messing", "plakette", "haut", "unterarm"]), below = new Set(["schoss", "latz"]), bare = occlusion({ parts: new Map([...parts].filter(([name]) => !laid.has(name))) }, free);
/** In der Bindehaltung steckt der Ärmel an der Achsel in der Weste und liegt dort in Falten aufeinander: Er wäre schwarz. Hebt er den Arm, stünden die Dreiecke als dunkle Zacken im hellen Tuch. */
const over = new Set(["weste", "latz", "band", "schoss"]), loose = occlusion({ parts: new Map([...parts].filter(([name]) => !over.has(name))) }, free);
/** Kleidung, in deren Falten es dunkler wird */
const VALLEYS: Readonly<Record<string, number>> = { hose: 0.55, hemd: 0.42, weste: 0.4 }, valleys = new Map(Object.entries(VALLEYS).map(([name, deep]) => [name, hollows(parts.get(name)!, deep)]));
const shade = (kept: Kept): Float32Array => { const out = full(kept), valley = valleys.get(kept.part.name); if (valley) kept.keep.forEach((v, i) => { out[i]! *= valley[v]!; }); if (/^(haar|bart)$/.test(kept.part.name)) out.forEach((open, i) => { out[i] = mix(0.35, 1, open); }); if (kept.part.name === "hemd") loose(kept).forEach((open, i) => { const [x, y, z] = [0, 1, 2].map((k) => kept.part.position[kept.keep[i]! * 3 + k]!) as [number, number, number], arm = Math.abs(x); out[i] = Math.max(out[i]!, 0.62 * open * smooth(0.06, 0.08, arm), 0.56 * smooth(0.075, 0.045, Math.hypot(arm - 0.085, y - 1.205, z))); }); if (below.has(kept.part.name)) bare(kept).forEach((open, i) => { out[i] = Math.max(out[i]!, 0.86 * open); }); return out; };
/** Alle Teile, gekürzt auf diese Fassung */
export const thinParts = (detail: Detail) => thinned(PLAN, parts, source, (part) => shade({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i) }), detail);
export const domus = (detail: Detail) => defineAsset({
  id: detail === "fein" ? fineOf(ID) : ID,
  // Maße in der Bindehaltung: Der Stiel reicht dort unter die Füße, deshalb ist das Maß höher als er selbst
  budget: { triangles: limitFor(PLAN.role, detail), size: [0.39, 2.02, 0.275] },
  async build(kit) {
    kit.ambient(false); // steht schon in A
    const slims = await thinParts(detail);
    counted(PLAN, slims.values(), detail);
    const make = (net: Look) => { const own = net.parts.map((n) => slims.get(n)!), geometry = assemble(net, own, shade); addData(geometry, own); return { net, geometry }; };
    const figure = bindFigure(kit, source, [...kept, ...NETS].map(make));
    figure.traverse((o) => { const stoff = NETS.find((n) => n.name === o.name)?.stoff ?? (o.name === "gesicht" ? "haut-domus" : undefined); if (stoff) o.userData.stoff = stoff; });
    addAnchors(kit, source.bones, (delivery.figure.height as number) + 0.08, anchors);
    return figure;
  },
  clips: () => source.clips,
});
export default domus("normal");
