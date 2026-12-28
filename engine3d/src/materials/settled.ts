// Schnee, der auf einer Figur liegen bleibt: auf Mütze, Haar und Schultern, nie auf Haut oder Leuchtendem. Eigene Fassung der
// Figurenmaterialien (`library.settled`), nur für Räume, in denen es schneit. Alle anderen behalten ihr Programm.
// Er sitzt als letzte Schicht über der fertigen Lichtantwort des Stoffs: matt, ohne Eigenlicht, so hell wie das Licht von oben.
import type { Object3D } from "three";
import { Vector2, type Node } from "three/webgpu";
import { cameraViewMatrix, float, Fn, If, mix, modelViewMatrix, normalGeometry, normalLocal, normalViewGeometry, normalWorldGeometry, positionGeometry, positionLocal, positionPrevious, positionViewDirection, smoothstep, uniform, vec3, vec4 } from "three/tsl";
import type { MaterialName } from "./names.ts";
import { under } from "./night.ts";
import type { LitFromBehind } from "./skipLamps.ts";
import { featureSize, hex, place, relief, sharp, type F, type V2, type V3 } from "./surface.ts";

/** Nur diese tragen Schnee. Gesicht, Haut, Schleier, Augen und alles Leuchtende nie. */
export const SNOWY = ["figur-stoff", "figur-haar", "figur-leder", "figur", "figur-hell"] as const satisfies readonly MaterialName[];
export type SnowyName = (typeof SNOWY)[number];
export const isSnowy = (name: string): name is SnowyName => (SNOWY as readonly string[]).includes(name);

/** Was am Netz steht: `snow` Menge 0 bis 1, Vorgabe keine. `snowFrom` Höhe in Bindehaltung (m), unter der keiner liegt, und ab der er überall liegen kann. */
export type SnowData = { snow?: number; snowFrom?: Vector2 };
type Frame = { object: Object3D | null };
const EVERYWHERE = new Vector2(-2, -1), dataOf = ({ object }: Frame) => (object?.userData ?? {}) as SnowData;
const amountOf = uniform(0).onObjectUpdate((frame: Frame) => dataOf(frame).snow ?? 0) as unknown as F;
const fromOf = uniform(EVERYWHERE).onObjectUpdate((frame: Frame) => dataOf(frame).snowFrom ?? EVERYWHERE) as unknown as V2;

/** Kacheln je Meter: Flecken von 3 bis 8 cm und lockere Krümel. Das Muster hängt an der Figur in Bindehaltung, es wandert beim Gehen nicht. */
const PATCHES = 3.5, CRUMBS = 18;
/** So dick (m) liegt voller Schnee: auf dem festen Leder der Mütze mehr als auf den Falten des Stoffs, dort ergäbe es Zacken */
const THICK = { leather: 0.014, cloth: 0.007 };
/** Wo Schnee liegen kann: 1 waagerecht und frei, 0 steil oder verdeckt. `rest` ist die Neigung in Bindehaltung, `now` die im Bild. */
export const bedOf = (rest: F, now: F, ao: F): F => smoothstep(0.3, 0.85, rest).mul(smoothstep(0.1, 0.6, now)).mul(smoothstep(0.3, 0.75, ao)) as F;
/** Flecken und Krümel aus ihren Höhen im Rauschen (0 bis 1). `near`: 1, wo man Krümel noch sieht */
export const grainOf = (patch: F, crumb: F, near: F): F => patch.sub(0.5).mul(1.15).add(crumb.sub(0.5).mul(near).mul(0.8)) as F;
/** Ort im Rauschen */
export const patternAt = (tiles: number): V3 => place.mul(tiles) as V3;
/** Höhe des Schnees über dem Rand des Flecks, darunter ist der Stoff frei. Die Form der Figur zählt mehr als das Muster: Oben liegt er zusammenhängend, zum Hang hin franst er aus. `grain`: Flecken und Krümel um 0. */
export const heapOf = (bed: F, grain: F, amount: F): F => bed.mul(2.1).sub(2.85).add(amount.mul(1.76)).add(grain) as F;
/** Rand von frei nach bedeckt, davor einzelne Krümel. Beim Anwachsen beginnt er aus dem Nichts, und ohne Platz (`bed` 0) liegt auch bei voller Menge keiner. */
export const coverOf = (heap: F, bed: F, crumb: F, near: F, amount: F): F => {
  const loose = smoothstep(-0.6, 0, heap).mul(smoothstep(0.58, 0.8, crumb)).mul(near).mul(0.65);
  return smoothstep(-0.1, 0.26, heap).max(loose).mul(smoothstep(0, 0.25, bed)).mul(smoothstep(0, 0.08, amount)) as F;
};

const steep = normalGeometry as unknown as V3, high = positionGeometry as unknown as V3;
/** Haar hat keinen eigenen Platz für die Neigung in Bindehaltung (16 Werte vom Netz zum Bildpunkt). Dort zählt nur, was im Bild fast waagerecht liegt. */
const layOf = (name: SnowyName, now: F, ao: F): F => bedOf((name === "figur-haar" ? now.sub(0.15) : steep.y) as F, now, ao).mul(smoothstep(fromOf.x, fromOf.y, high.y)) as F;

/** Hebt die Oberfläche um die Dicke des Schnees an, damit er auch am Umriss aufträgt. Ohne Flecken: Die sieht man am Umriss nicht. Gerade nach oben und mit weichem Verlauf, sonst rissen Kanten auf. */
export const raised = (name: SnowyName, ao: F): V3 => Fn((builder) => {
  const over = smoothstep(-0.1, 1, normalLocal.y).mul(smoothstep(-0.1, 1, steep.y)).mul(smoothstep(0.3, 0.75, ao)).mul(smoothstep(fromOf.x, fromOf.y, high.y));
  const d = vec3(0, over.mul(smoothstep(0.15, 0.9, amountOf)).mul(name === "figur-leder" ? THICK.leather : THICK.cloth), 0).toVar();
  // Dieselbe Hebung im vorigen Bild, sonst meldete eine stehende Figur Bewegung
  if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) (positionPrevious as unknown as Var).addAssign(d);
  return positionLocal.add(d);
})() as unknown as V3;

const SHADE = 0xaebdd8, BRIGHT = 0xe6ecf6, /** Wie der Schnee am Boden: nimmt Blau und Grün etwas weg */ DUSTED = 0xf2d0c4;
/** Heller wird er nicht, sonst leuchtete er unter den starken Lampen, von denen der Lichtsaum lebt */
const MOST = 0.75;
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
      const patch = relief(patternAt(PATCHES)).toVar(), near = sharp(featureSize(CRUMBS)), crumb = relief(patternAt(CRUMBS)).toVar();
      const bed = layOf(name, normalWorldGeometry.y as F, ao).toVar() as unknown as F;
      (heap as unknown as Var).assign(heapOf(bed, grainOf(patch.w as F, crumb.w as F, near), amountOf));
      (cover as unknown as Var).assign(coverOf(heap, bed, crumb.w as F, near, amountOf));
      // Am Rand rundet er sich ab, in der Mitte liegt er flacher als der Stoff darunter
      const edge = smoothstep(0.5, 0, heap), up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz, slope = patch.xyz.mul(edge.mul(-0.9).sub(0.12)).sub(crumb.xyz.mul(near).mul(0.22));
      (normal as unknown as Var).assign(mix(normalViewGeometry, up, 0.3).add(modelViewMatrix.mul(vec4(slope, 0)).xyz).normalize());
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
      outgoingLight.assign(outgoingLight.mul(smoothstep(-0.22, 0.02, heap).mul(0.35).oneMinus()));
      const thick = smoothstep(0, 0.7, heap), color = mix(hex(SHADE), hex(BRIGHT), thick.mul(0.8).add(0.2)).mul(hex(DUSTED));
      const snow = under(color.mul(irradiance.mul(mix(0.6, 1, ao)).add(lit)).div(Math.PI) as V3, float(MOST) as F);
      outgoingLight.assign(mix(outgoingLight, snow, cover));
    });
  };
}
