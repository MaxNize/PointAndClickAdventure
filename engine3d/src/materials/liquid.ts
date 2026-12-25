// Leuchtende Flüssigkeit: Farbe und Helligkeit wie `leuchten-<farbe>` (recipes.ts), dazu langsame Schlieren im Inneren, ein
// heller Rand an der Oberfläche, eine zweite Farbe und bei `schnitt` ein Füllstand. Alles steht je Netz in liquidState.ts
// und ändert sich ohne neues Programm. Ein Griff ins Rauschen, wie das Rezept, das es ersetzt.
import { Color, DoubleSide, Vector4, WebGLCoordinateSystem, type NodeBuilder, type Object3D } from "three/webgpu";
import { cameraPosition, cameraProjectionMatrix, faceDirection, float, Fn, max, mix, modelViewMatrix, modelWorldMatrixInverse, mrt, normalGeometry, normalView, packNormalToRGB, positionGeometry, positionView, positionViewDirection, select, smoothstep, transformNormalToView, uniform, vec3, vec4 } from "three/tsl";
import { footprint } from "./filter.ts";
import { readLiquid } from "./liquidState.ts";
import { GLOW_COLORS, type GlowName } from "./names.ts";
import { RoomMaterial } from "./roomMaterial.ts";
import { blend, cavity, createParams, detail, hex, place, readSurface, type F, type V3, type V4 } from "./surface.ts";

export type LiquidShape = "kugel" | "schnitt";
type Update = { object: Object3D | null };
/** Schaut die Wand zum Betrachter? */
type Side = Parameters<typeof select>[0];

/** Nach diesem Weg durch die Flüssigkeit, in Metern, leuchtet sie zu gut zwei Dritteln. */
const DEPTH = 0.085;

/** Breite des hellen Rands in Metern, mindestens anderthalb Bildpunkte. Weiter weg wird er dafür schwächer, sonst hellte er den ganzen Trank auf. */
const RIM = 0.0007;
/** Weichheit der Grenze zwischen zwei Farben. */
const SOFT = 0.4;

/** Weg des Blicks durch die Flüssigkeit in Metern. Auf der Oberfläche genau (bis zur Rückwand), an der Vorderwand geschätzt wie in
 * einem runden Gefäß. Am vorderen Rand der Oberfläche sind beide gleich lang, deshalb gehen sie dort ineinander über. */
const wayThrough = (front: Side, ray: V3, surface: V3): F => {
  const round = normalGeometry.dot(ray.normalize()).clamp(0, 1).mul(positionGeometry.xz.length()).mul(2);
  return select(front, round, surface.sub(positionGeometry).length()) as F;
};
/** Leuchten von `schnitt`: Wo der Blick wenig Flüssigkeit trifft, ist sie dunkel und satt, in der Mitte hell. So wirkt sie rund und klar. */
function depths(c: V3, way: F, streak: F, front: Side): V3 {
  const full = way.div(-DEPTH).exp().oneMinus() as F, deep = c.pow(vec3(2)).mul(0.26) as V3;
  return mix(deep, c.mul(2), full.mul(streak.mul(select(front, 0.34, 0.16)).add(select(front, 0.72, 0.66)))) as V3;
}

/** Tiefe eines Orts in Blickachsen, wie die Grafikkarte sie rechnet: über die ganze Projektion, denn im Spiegelbild des Bodens liegt
 * die Nahebene schräg (src/render/floorEye.ts). WebGL2 zählt dabei von −1 bis 1, WebGPU schon von 0 bis 1. */
const depthAt = Fn(([at]: [V3], { renderer }: NodeBuilder) => {
  const clip = cameraProjectionMatrix.mul(vec4(at, 1)).toVar(), z = clip.z.div(clip.w) as F;
  return renderer.coordinateSystem === WebGLCoordinateSystem ? z.mul(0.5).add(0.5) : z;
});

/** Tiefe und Normale der Oberfläche statt der Rückwand, durch die man sie sieht. Sonst verdeckt das Gefäß sie, und auf dem Trank liegt Grieß.
 * Außerhalb des Gefäßes behält die Rückwand ihre Tiefe, sonst überdeckte sie die Vorderwand. */
function onSurface(m: RoomMaterial, front: Side, surface: V3, normal: V3, level: V4): void {
  const open = uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { self.value.copy(readLiquid(object).open); }) as unknown as V4;
  // Höhe der Oberfläche auf der Achse
  const middle = level.w.sub(level.x.mul(open.x)).sub(level.z.mul(open.y)).div(level.y.max(0.2)) as F;
  const at = select(surface.xz.sub(open.xy).length().lessThan(open.z.add(surface.y.sub(middle).mul(open.w))), modelViewMatrix.mul(vec4(surface, 1)).xyz, positionView) as V3;
  m.depthNode = depthAt(select(front, positionView, at) as V3);
  m.mrtNode = mrt({ normal: vec4(packNormalToRGB(normal), 0) });
}

export function liquidMaterial(name: GlowName, shape: LiquidShape, glow: F): RoomMaterial {
  const params = createParams(0), s = readSurface(params), cut = shape === "schnitt";
  const level = uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { self.value.copy(readLiquid(object).level); }) as unknown as V4;
  const second = uniform(new Color()).onObjectUpdate(({ object }: Update, self: { value: Color }) => { self.value.copy(readLiquid(object).second); }) as unknown as V3;
  const share = uniform(0).onObjectUpdate(({ object }: Update) => readLiquid(object).mix) as unknown as F, clock = uniform(0).onObjectUpdate(({ object }: Update) => readLiquid(object).time) as unknown as F;

  const above = positionGeometry.dot(level.xyz).sub(level.w) as F, front = faceDirection.greaterThan(0);
  // `schnitt`: Durch die offene Oberfläche sieht man die Rückwand des Netzes. Gerechnet wird dort, wo der Blick auf die
  // Oberfläche trifft, sonst schwämme das Muster an der Wand.
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz as V3, ray = eye.sub(positionGeometry) as V3;
  const surface = positionGeometry.sub(ray.mul(above.div(max(ray.dot(level.xyz), 1e-5)))) as V3;
  const offset = place.sub(positionGeometry) as V3, spot = (cut ? select(front, positionGeometry, surface).add(offset) : place) as V3;
  const normal = (cut ? select(front, normalView, transformNormalToView(level.xyz as V3)) : normalView) as V3;

  // Langsam ziehende Schlieren: Das Muster verdreht sich um die Senkrechte und steigt dabei
  const sway = vec3(spot.y.mul(70).add(clock.mul(0.45)).sin(), clock.mul(-0.05), spot.y.mul(55).sub(clock.mul(0.35)).cos()).mul(vec3(0.03, 1, 0.03));
  const noise = detail(spot.mul(vec3(9, 6, 9)).add(sway) as V3), streak = smoothstep(0.32, 0.68, noise.x) as F;
  // Anteil 0 und 1 sind genau die reinen Farben, dazwischen wandert die Grenze durch das Muster
  const line = share.mul(1 + 2 * SOFT).sub(SOFT) as F, border = line.sub(smoothstep(0.2, 0.8, noise.y)) as F, blendIn = smoothstep(-SOFT, SOFT, border) as F;

  const c = blend(hex(GLOW_COLORS[name.slice(9) as keyof typeof GLOW_COLORS]), second, blendIn).pow(vec3(1.2)) as V3, core = normal.dot(positionViewDirection).clamp(0, 1).pow(2) as F;
  const width = max(footprint.mul(1.5), RIM) as F, rim = smoothstep(width.negate(), width.mul(-0.35), above) as F;
  const m = new RoomMaterial();
  m.name = name;
  m.colorNode = c.mul(0.25).mul(cavity(s.ao)).mul(s.tone);
  m.roughnessNode = float(cut ? 0.12 : 0.35);
  m.metalness = 0;
  m.aoNode = s.ao;
  const inside = cut ? depths(c, wayThrough(front, ray, surface), streak, front) : blend(c, hex(0xfff8e0), core.mul(0.1).mul(glow.clamp(0, 1)) as F).mul(core.mul(0.9).add(0.9)).mul(streak.mul(0.28).add(0.845)) as V3;
  m.emissiveNode = mix(inside, blend(c, hex(0xfff8e0), 0.14).mul(1.8), rim.mul(0.55).mul(float(RIM).div(width))).mul(glow);
  if (cut) { m.normalNode = normal; m.maskNode = above.lessThanEqual(0); m.side = DoubleSide; onSurface(m, front, surface, normal, level); }
  return m;
}
