// Schnee, der auf einer Figur liegen bleibt: auf Mütze, Haar und Schultern, nie auf Haut oder Leuchtendem. Eigene Fassung der
// Figurenmaterialien (`library.settled`), nur für Räume, in denen es schneit. Alle anderen behalten ihr Programm.
// Er sitzt als letzte Schicht über der fertigen Lichtantwort des Stoffs: matt, ohne Eigenlicht, so hell wie das Licht von oben.
import type { Object3D } from "three";
import { Vector2, type Node } from "three/webgpu";
import { attribute, cameraViewMatrix, dFdx, dFdy, faceDirection, float, Fn, If, mix, modelViewMatrix, normalViewGeometry, normalWorldGeometry, positionGeometry, positionLocal, positionPrevious, positionView, positionViewDirection, smoothstep, uniform, varying, vec3, vec4 } from "three/tsl";
import { readsMesh } from "./meshValue.ts";
import type { MaterialName } from "./names.ts";
import { under } from "./night.ts";
import type { LitFromBehind } from "./skipLamps.ts";
import { SNOW_BED } from "./snowBed.ts";
import { detail, featureSize, hex, place, relief, sharp, type F, type V2, type V3, type V4 } from "./surface.ts";

/** Nur diese tragen Schnee. Gesicht, Haut, Schleier, Augen und alles Leuchtende nie. */
export const SNOWY = ["figur-stoff", "figur-haar", "figur-leder", "figur", "figur-hell"] as const satisfies readonly MaterialName[];
export type SnowyName = (typeof SNOWY)[number];
export const isSnowy = (name: string): name is SnowyName => (SNOWY as readonly string[]).includes(name);

/** Was am Netz steht: `snow` Menge 0 bis 1, Vorgabe keine. `snowFrom` Höhe in Bindehaltung (m), unter der keiner liegt, und ab der er überall liegen kann. */
export type SnowData = { snow?: number; snowFrom?: Vector2 };
type Frame = { object: Object3D | null };
const EVERYWHERE = new Vector2(-2, -1), dataOf = ({ object }: Frame) => (object?.userData ?? {}) as SnowData;
const amountOf = readsMesh(uniform(0).onObjectUpdate((frame: Frame) => dataOf(frame).snow ?? 0), "snow") as unknown as F;
const fromOf = readsMesh(uniform(EVERYWHERE).onObjectUpdate((frame: Frame) => dataOf(frame).snowFrom ?? EVERYWHERE), "snowFrom") as unknown as V2;

/** Kacheln je Meter: Buchten im Rand von 5 bis 10 cm und Krümel. Das Muster hängt an der Figur in Bindehaltung, es wandert beim Gehen nicht. */
const BAYS = 3, CRUMBS = 9;
/** So dick (m) liegt voller Schnee. Auf Leder dünner: Bänder und Riemen liegen dicht an Glas und Leuchtendem, höher gehoben schöben sie sich davor. */
const THICK = { leather: 0.004, cloth: 0.01 };
/** Wo Schnee liegen kann: 1 waagerecht und frei, 0 steil oder verdeckt. `rest` kommt gemittelt vom Netz (snowBed.ts), `now` ist die Neigung im Bild: Erst fast senkrecht rutscht er ab, sonst wüchse und schrumpfte der Fleck auf der Schulter mit jedem Armschwung. */
export const bedOf = (rest: F, now: F): F => smoothstep(0.3, 0.97, rest).mul(smoothstep(0, 0.2, now)) as F;
/** Buchten und Krümel aus ihren Höhen im Rauschen (0 bis 1), um 0. `near`: 1, wo man Krümel noch sieht */
export const grainOf = (bay: F, crumb: F, near: F): F => bay.sub(0.5).mul(1.7).add(crumb.sub(0.5).mul(near).mul(0.16)) as F;
/** Ort im Rauschen */
export const patternAt = (tiles: number): V3 => place.mul(tiles) as V3;
/** So eben muss es sein, damit bei dieser Menge Schnee liegt: erst nur die Kuppe, zuletzt auch die Hänge */
const levelOf = (amount: F): F => mix(1.12, 0.08, amount) as F;
/** Höhe des Schnees über seinem Rand, unter 0 ist der Stoff frei. Die Form der Figur entscheidet: Oben liegt er zusammenhängend. Das Muster zählt erst am Hang, dort löst er sich in Reste auf. */
export const heapOf = (bed: F, grain: F, amount: F): F => bed.sub(levelOf(amount)).mul(1.5).add(grain.mul(mix(1, 0.45, bed))) as F;
/** Einzelne Reste vor dem Rand, je weiter unten, desto seltener. Am Steilen ist nichts, auch kein Schatten eines Randes. `spot`: zweites Muster aus demselben Griff */
export const withRests = (heap: F, spot: F, bed: F): F => heap.max(spot.sub(0.6).mul(2.2).add(heap.min(0).mul(0.75))).sub(smoothstep(0, 0.25, bed).oneMinus()) as F;
/** Rand von frei nach bedeckt, davor ein Hauch. Beim Anwachsen beginnt er aus dem Nichts, und ohne Platz (`bed` 0) liegt auch bei voller Menge keiner. */
export const coverOf = (heap: F, bed: F, amount: F): F => {
  const breath = smoothstep(-0.3, 0, heap).mul(0.22);
  return smoothstep(-0.03, 0.12, heap).max(breath).mul(smoothstep(0, 0.06, bed)).mul(smoothstep(0, 0.08, amount)) as F;
};
/** Querschnitt des Randes: steigt rund auf und bleibt dann eben, 0 bis 1 */
export const profileOf = (heap: F): F => heap.div(0.45).clamp(0, 1).oneMinus().pow(2).oneMinus() as F;

const high = positionGeometry as unknown as V3, meshBed = attribute<"float">(SNOW_BED, "float") as unknown as F;
const above = smoothstep(fromOf.x, fromOf.y, high.y) as F;
/** Haar hat keinen eigenen Platz für die Neigung in Bindehaltung (16 Werte vom Netz zum Bildpunkt). Dort zählt nur, was im Bild fast waagerecht liegt. */
const layOf = (name: SnowyName, now: F, ao: F): F => (name === "figur-haar" ? smoothstep(0.6, 0.98, now).mul(smoothstep(0.5, 0.9, ao)) : bedOf(varying(meshBed) as unknown as F, now)).mul(above) as F;

type Raised = "figur-leder" | "figur-stoff";
export const isRaised = (name: SnowyName): name is Raised => name === "figur-leder" || name === "figur-stoff";
/** Hebt die Oberfläche um die Dicke des Schnees an, damit er auch am Umriss aufträgt. Gerade nach oben und nur nach dem Ort, nicht nach der Neigung: So heben sich Ober- und Unterseite eines dünnen Schirms gemeinsam, sonst klaffte seine Kante auf. Nur Stoff und Leder: Haar liest schon acht Werte je Ecke, mehr erlaubt WebGPU nicht, und gehobene Kleinteile wie der Brillenrand schöben sich vor das Glas. */
export const raised = (name: Raised): V3 => Fn((builder) => {
  const heap = heapOf(bedOf(meshBed, float(1) as F), float(0) as F, amountOf), thick = name === "figur-leder" ? THICK.leather : THICK.cloth;
  const d = vec3(0, smoothstep(0, 0.6, heap).mul(above).mul(mix(0.35, 1, amountOf)).mul(thick), 0).toVar();
  // Dieselbe Hebung im vorigen Bild, sonst meldete eine stehende Figur Bewegung
  if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) (positionPrevious as unknown as Var).addAssign(d);
  return positionLocal.add(d);
})() as unknown as V3;

/** Kippt `normal` nach einer Höhe in Metern, über Bildschirmableitungen (wie `tiltHeight` in surface.ts, dort nur für die Normale des Netzes) */
const tilted = (normal: V3, height: F): V3 => {
  const sx = dFdx(positionView), sy = dFdy(positionView), r1 = sy.cross(normal), r2 = normal.cross(sx), det = sx.dot(r1).mul(faceDirection);
  return det.abs().mul(normal).sub(det.sign().mul(r1.mul(dFdx(height)).add(r2.mul(dFdy(height))))).normalize() as V3;
};

const SHADE = 0xaebdd8, BRIGHT = 0xe6ecf6, /** Wie der Schnee am Boden: nimmt Blau und Grün etwas weg */ DUSTED = 0xf2d0c4;
/** Heller wird er nicht, sonst leuchtete er unter den starken Lampen, von denen der Lichtsaum lebt */
const MOST = 0.75;
/** Höhe des Randes (m) für das Licht */
const EDGE_HIGH = 0.014;
/** Sanfte Wellen auf der Decke (m) */
const WAVES = 0.014;
type Var = Node<"vec3"> & { assign(n: unknown): void; addAssign(n: unknown): void };
type Direct = { lightDirection: V3; lightColor: V3; reflectedLight: object };
type Context = { context: { outgoingLight: Var; irradiance: V3; reflectedLight: object } };
type Model = LitFromBehind & { start(b: unknown): void; direct(input: Direct, b: Context): void; finish(b: Context): void };

/** Hängt den Belag an ein frisches Lichtmodell: nach allen anderen Antworten, vor `skipLamps`. `ao`: gemalte Verdeckung. */
export function settle(plain: object, ao: F, name: SnowyName): void {
  const model = plain as Model, start = model.start.bind(model), direct = model.direct.bind(model), finish = model.finish.bind(model), on = amountOf.greaterThan(0);
  let lit: Var, heap: F, cover: F, normal: V3;
  model.start = (b) => {
    lit = vec3(0).toVar() as unknown as Var; normal = vec3(0, 0, 1).toVar() as unknown as V3; heap = float(-1).toVar() as unknown as F; cover = float(0).toVar() as unknown as F;
    If(on, () => {
      const near = sharp(featureSize(CRUMBS)), crumb = relief(patternAt(CRUMBS)).toVar(), blots = detail(patternAt(BAYS)).toVar() as unknown as V4, bay = blots.x as F;
      const bed = layOf(name, normalWorldGeometry.y as F, ao).toVar() as unknown as F;
      (heap as unknown as Var).assign(withRests(heapOf(bed, grainOf(bay, crumb.w as F, near), amountOf), blots.y as F, bed));
      (cover as unknown as Var).assign(coverOf(heap, bed, amountOf));
      // Der Schnee glättet, was unter ihm liegt, und fällt an seinem Rand rund ab
      const up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz, soft = mix(normalViewGeometry, up, 0.3).sub(modelViewMatrix.mul(vec4(crumb.xyz.mul(near).mul(0.06), 0)).xyz).normalize().toVar() as unknown as V3;
      (normal as unknown as Var).assign(tilted(soft, profileOf(heap).mul(EDGE_HIGH).add(bay.mul(WAVES)).mul(sharp(0.02)) as F));
    });
    start(b);
  };
  model.direct = (input, b) => {
    direct(input, b);
    // Der Glanz des Messgitters kommt auch hier an, sein zerstreutes Licht steckt schon in `irradiance`.
    if (input.reflectedLight !== b.context.reflectedLight) return;
    If(cover.greaterThan(0), () => {
      // Schnee streut: Licht läuft etwas um die Kante, im Gegenlicht glimmt sein Saum
      const thru = positionViewDirection.dot(input.lightDirection).negate().clamp(0, 1).pow(3).mul(0.15);
      lit.addAssign(input.lightColor.mul(normal.dot(input.lightDirection).add(0.2).div(1.2).clamp(0, 1).add(thru)));
    });
  };
  model.finish = (b) => {
    finish(b);
    If(on, () => {
      const { outgoingLight, irradiance } = b.context;
      // Der Stoff dicht unter dem Rand liegt im Schatten des Schnees, das gibt ihm Dicke
      outgoingLight.assign(outgoingLight.mul(smoothstep(-0.25, 0.02, heap).mul(smoothstep(0, 0.08, amountOf)).mul(0.4).oneMinus()));
      const thick = smoothstep(0, 0.9, heap), color = mix(hex(SHADE), hex(BRIGHT), thick.mul(0.8).add(0.2)).mul(hex(DUSTED));
      const snow = under(color.mul(irradiance.mul(mix(0.8, 1, ao)).add(lit)).div(Math.PI) as V3, float(MOST) as F);
      outgoingLight.assign(mix(outgoingLight, snow, cover));
    });
  };
}
