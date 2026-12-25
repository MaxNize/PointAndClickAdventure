// Farbige Figur (nur Vita). COLOR_0 ist hier wie bei `bild` die sichtbare Farbe in sRGB, A die Verdeckung.
// Die Farbe trägt die gemalte Verdeckung der Vorlage schon in sich, deshalb wirkt A farbig nicht noch einmal, sondern erst dunkel.
// Leder, Gewebe und Haarsträhnen hatten bei ihm je eine Normalenkarte. Hier entstehen sie aus dem Rauschen und der UV in
// Metern, in seinen Maßen. Wie die Figur auf das Licht des Raums antwortet, steht in figureMaterial.ts.
import { abs, attribute, float, floor, fract, mix, normalView, positionViewDirection, select, smoothstep, sRGBTransferEOTF, uniform, uv, varying, vec2, vec3 } from "three/tsl";
import type { Object3D } from "three";
import { MATERIALS, type FigureColorName } from "./names.ts";
import { darkFabric, plainFabric } from "./recipes-stoff.ts";
import type { Look, Recipe } from "./recipes.ts";
import { blend, cavity, featureSize, hex, place, relief, sharp, tilt, tiltUv, visibleAlong, type F, type ParamNodes, type Surface, type V2, type V3, type V4 } from "./surface.ts";

type FigureLook = Look & { ownTone: true };
/** Farbe, Rauheit und Struktur einer farbigen Oberfläche. `slope` ist die Steigung in UV-Richtung. */
type Paint = { color: V3; rough?: F; slope?: V2; emissive?: V3 };

/** Heller oder tiefer Ton im Dunkeln: `extras.dark` am Netz nennt `figur-hell` oder `figur`. */
const bright = () => uniform(0).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.dark === "figur-hell" ? 1 : 0)) as unknown as F;
/** Eigenleuchten je Objekt (`userData.glow`), Vorgabe keins. */
const shine = () => uniform(0).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.glow as number | undefined) ?? 0) as unknown as F;
const grazing = (): F => normalView.dot(positionViewDirection).clamp(0, 1).oneMinus() as F;

/** Ein Griff ins Rauschen je Material: farbig in UV-Metern (`at`), dunkel im Raum der Figur wie bei Lio. */
type Weave = { at: V3; /** Kacheln je Meter */ scale: number };
const SILHOUETTE = 22;
/** Fast schwarzes Tuch mit Lichtsaum nach Artstyle: Lio, Kolben, Hubert und Vita in Dunkel. */
const silhouette = (base: V3, rim: V3, cloth: V4, { ao, tone }: Pick<Surface, "ao" | "tone">): Look => {
  const near = sharp(featureSize(SILHOUETTE)), graze = grazing().pow(4) as F;
  return { color: blend(base, rim, graze.mul(0.8) as F).mul(cloth.w.sub(0.5).mul(near).mul(0.5).add(1)).mul(cavity(ao, 0.6)).mul(tone) as V3, rough: float(0.6) as F, metal: float(0.88) as F, normal: tilt(cloth.xyz.mul(0.1).mul(near) as V3) };
};
const DEEP = [0x110b0e, 0xb56f52] as const, LIGHT = [0x553a44, 0xc98260] as const;

/** Haut wird zum Rand hin wärmer statt grauer, dort scheint das Licht hindurch. Sie streut auch innen, das macht sie heller als ihre
 *  Farbe: Ohne das sah die blasse Haut der Vorlage zwischen den hellen Wänden braungrau aus. */
const skin = (paint: V3): Paint => ({ color: paint.mul(mix(vec3(1.3, 1.27, 1.24), vec3(1.36, 1.17, 1.05), grazing().pow(2))) as V3 });

/** Genarbtes Leder: flache Felder von rund 4 mm mit Furchen dazwischen, die Höhen etwas heller und glatter gegriffen. */
const LEATHER = 17;
const leather = (paint: V3, grain: V4): Paint => {
  const near = sharp(featureSize(LEATHER)), furrow = smoothstep(0.62, 0.3, grain.w) as F;
  return {
    color: paint.mul(mix(float(1), mix(float(1.08), float(0.66), furrow), near)) as V3,
    // Streifendes Gegenlicht machte aus Schirm und Säumen helle Striche, deshalb wird es zum Rand hin stumpf
    rough: mix(float(0.52).add(furrow.mul(0.2).mul(near)), 0.92, grazing().pow(1.5)) as F,
    slope: grain.xy.mul(mix(float(0.05), float(0.62), smoothstep(0.62, 0.36, grain.w))).mul(near) as V2,
  };
};

/** Leinwandbindung: Fäden von 1,9 mm, abwechselnd längs und quer oben. */
const cloth = (paint: V3): Paint => {
  const at = uv() as V2, grid = at.div(0.0019) as V2, id = floor(grid) as V2, p = fract(grid).sub(0.5) as V2, near = visibleAlong(at, 0.0019), odd = fract(id.x.add(id.y).mul(0.5)).greaterThan(0.25);
  const round = p.mul(abs(p)).mul(4) as V2, slope = select(odd, vec2(round.x.mul(0.3), round.y), vec2(round.x, round.y.mul(0.3))) as V2, gap = smoothstep(0.3, 0.5, select(odd, abs(p.y), abs(p.x))) as F;
  const soft = grazing().pow(3).mul(0.3) as F, fade = near.x.min(near.y) as F;
  return { color: paint.mul(gap.mul(fade).mul(0.16).oneMinus()).mul(soft.add(1)) as V3, slope: slope.mul(0.34).mul(fade) as V2 };
};

/** Haar: Strähnen laufen in U, der Glanz bricht sich quer dazu. */
const HAIR = 19;
const hair = (paint: V3, strand: V4): Paint => {
  const near = sharp(featureSize(HAIR));
  return { color: paint.mul(strand.w.sub(0.5).mul(0.5).mul(near).add(1)) as V3, rough: float(0.46).add(strand.w.sub(0.5).mul(0.3)) as F, slope: vec2(0, strand.y.mul(0.5).mul(near)) as V2 };
};

type FigureName = FigureColorName | "figur" | "figur-hell";
const plain = ([base, rim]: readonly [number, number]): Recipe => (s, { fabric }) => fabric ? plainFabric(s) : silhouette(hex(base), hex(rim), relief(place.mul(SILHOUETTE) as V3), s);
/** Ort im Rauschen. Der neue Stoff bleibt auch dunkel in UV-Metern, sein Leder ist feiner genarbt. */
const woveAt = (name: FigureColorName, at: V3, scale: number, own: V3, { dark, fabric }: ParamNodes): V3 => (fabric ? at.mul(name === "figur-leder" ? scale * 2.1 : scale) : mix(at.mul(scale), own, dark as unknown as F)) as V3;
const weaveOf = (woven?: Look) => (woven?.weave ? { weave: woven.weave } : {});
const both = (name: FigureColorName, look: (paint: V3, grain: V4) => Paint, { at, scale }: Partial<Weave> = {}, extra: Partial<Look> = {}): Recipe => (_, params: ParamNodes): FigureLook => {
  const v = attribute<"vec4">("color", "vec4"), paint = varying(sRGBTransferEOTF(v.rgb) as V3) as V3, ao = varying(v.a as F) as F, dark = params.dark as unknown as F, tone = bright(), own3 = place.mul(SILHOUETTE) as V3;
  const grain = relief(at && scale ? woveAt(name, at, scale, own3, params) : own3), own = look(paint, grain);
  // Neuer Stoff: dieselbe Struktur wie in Farbe, dazu Glanz und Flaum je Familie
  const woven = params.fabric ? darkFabric(name, { shade: look(vec3(1) as V3, grain).color, slope: own.slope, grain }, ao) : undefined;
  // Die dunkle Figur liest Verdeckung und Tönung der Vertexfarbe. Hier bekommt sie A und keine Tönung.
  const night = woven ?? silhouette(blend(hex(DEEP[0]), hex(LIGHT[0]), tone), blend(hex(DEEP[1]), hex(LIGHT[1]), tone), grain, { ao, tone: float(1) as F });
  return {
    ownTone: true, ao: mix(float(1), ao, dark) as F, color: mix(own.color.mul(params.brightness), night.color, dark) as V3,
    rough: mix(own.rough ?? float(MATERIALS[name].rough), night.rough, dark) as F, metal: mix(float(0), night.metal!, dark) as F,
    normal: mix(own.slope ? tiltUv(own.slope, uv() as V2) : normalView, night.normal!, dark).normalize() as V3, ...(own.emissive ? { emissive: own.emissive } : {}), ...weaveOf(woven), ...extra,
  };
};

/** Ort im Rauschen aus der UV. Strähnen sind in U fünfzehnmal so lang wie breit. */
const uvAt = (u: number, v: number): V3 => vec3((uv() as V2).mul(vec2(u, v)), 0.02) as V3;
export const FIGURE_RECIPES: Record<FigureName, Recipe> = {
  figur: plain(DEEP), "figur-hell": plain(LIGHT),
  "figur-gesicht": both("figur-gesicht", skin), "figur-haut": both("figur-haut", skin), "figur-stoff": both("figur-stoff", cloth),
  "figur-haar": both("figur-haar", hair, { at: uvAt(0.07, 1), scale: HAIR }), "figur-leder": both("figur-leder", leather, { at: uvAt(1, 1), scale: LEATHER }),
  "figur-schleier": both("figur-schleier", (paint) => ({ color: paint }), {}, { both: true }),
  // Lichtpunkte im Auge, Brille, Brosche. Im Probelicht des Baukastens leuchteten sie voll, im Dämmerlicht wären das Lampen.
  "figur-glanz": both("figur-glanz", (paint) => ({ color: paint, emissive: paint.mul(shine()).mul(0.22) as V3 })),
};
