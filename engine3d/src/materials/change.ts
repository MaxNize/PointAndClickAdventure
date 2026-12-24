// Zweite Fassung eines Materials, die sich verwandelt (docs/effekte.md). Eine Linie läuft von ihren Ausgangspunkten über die
// Oberfläche: davor das alte Rezept, dahinter der neue Stoff, dazwischen eine glühende Kante. Gerechnet wird am Ort des Netzes in
// Ruhe, deshalb klebt die Linie an bewegten Teilen. Gold, Stein und Asche sind nur Zahlen (changeState.ts), das Programm bleibt.
// Zwei Griffe ins Rauschen mehr, beide nur dort, wo sie zählen: Vor der Verwandlung liest hier nichts.
import { Color, Matrix4, Vector3, Vector4, type Mesh, type Node, type Object3D } from "three/webgpu";
import { Fn, fwidth, max, min, mix, normalView, positionGeometry, positionLocal, select, smoothstep, uniform, varying, vec3, vec4 } from "three/tsl";
import { frontOf, ORIGINS, readChange, type ChangeRun } from "./changeState.ts";
import { footprint, lookupWhere, sharpFootprint } from "./filter.ts";
import { NOISE_SIZE, noiseTextures } from "./noise.ts";
import { blend, place, skew, tilt, unskew, type F, type V3, type V4 } from "./surface.ts";

export type SurfaceNodes = { color: V3; rough: F; metal: F; normal: V3; emissive: V3 | null; ao: F; /** Tönung der Vertexfarbe, um 1 */ tone: F };

/** Kacheln je Meter für den ausgefransten Rand, zugleich die Flecken des neuen Stoffs */
const PATCHES = 3.1;

type Update = { object: Object3D | null };
const run4 = (read: (run: ChangeRun) => Vector4) => uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { self.value.copy(read(readChange(object).run)); }) as unknown as V4;
const tone = (read: (run: ChangeRun) => Color) => uniform(new Color()).onObjectUpdate(({ object }: Update, self: { value: Color }) => { self.value.copy(read(readChange(object).run)); }) as unknown as V3;

/** Ort in den Achsen des Raums, in Ruhe. `positionLocal` ist bei Figuren schon die bewegte Lage, bei Instanzen fehlt sonst ihr Platz. */
const restPlace = Fn((builder) => ((builder as unknown as { object: Mesh & { isInstancedMesh?: true } }).object.isInstancedMesh ? positionLocal : positionGeometry)) as unknown as () => V3;

export function changing(old: SurfaceNodes): SurfaceNodes & { /** Anteil des neuen Stoffs */ share: F; /** So viel Farbe verliert die Spiegelung */ pure: F } {
  const toRoom = uniform(new Matrix4()).onObjectUpdate(({ object }: Update, self: { value: Matrix4 }) => { self.value.copy(readChange(object).toRoom); }) as unknown as Node<"mat4">;
  const front = uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { const f = frontOf(readChange(object).run); self.value.set(f.line, f.any, f.all, f.heat); }) as unknown as V4;
  const body = run4((r) => r.body), rim = run4((r) => r.rim), axis = run4((r) => r.axis), color = tone((r) => r.color), dark = tone((r) => r.dark), glow = tone((r) => r.edge);
  const origins = Array.from({ length: ORIGINS }, (_, i) => uniform(new Vector3()).onObjectUpdate(({ object }: Update, self: { value: Vector3 }) => { self.value.copy(readChange(object).run.origins[i]!); }) as unknown as V3);

  const at = varying(toRoom.mul(vec4(restPlace(), 1)).xyz) as V3;
  const away = origins.map((o) => at.distance(o) as F).reduce((a, b) => min(a, b) as F), way = select(axis.xyz.dot(axis.xyz).greaterThan(0.5), at.dot(axis.xyz).add(axis.w), away) as F;
  const spots = lookupWhere(noiseTextures().detail, skew(place.mul(PATCHES) as V3), PATCHES, front.y as F);
  // Grob ausgefranst, feine Zähne darauf
  const torn = spots.x.mul(0.7).add(spots.z.mul(0.3)).sub(0.5).mul(2) as F, ahead = front.x.sub(way).add(torn.mul(rim.y)) as F;
  // Weg entlang der Oberfläche: Wo sie quer zum Weg liegt (Bauch), wäre die Kante sonst handbreit.
  const behind = ahead.div(fwidth(way).div(footprint.max(1e-6)).clamp(0.3, 1)).toVar() as F;
  // Kante mindestens drei Bildpunkte breit, der Übergang der Stoffe anderthalb
  const width = max(rim.x, footprint.mul(3)) as F, soft = footprint.mul(0.75).max(rim.x.mul(0.15)) as F;
  const share = max(smoothstep(soft.negate(), soft, behind).mul(front.y), front.z).toVar() as F;

  const grain = lookupWhere(noiseTextures().relief, skew(place.mul(body.z) as V3), body.z as F, share.mul(smoothstep(1.7, 0.8, sharpFootprint.mul(body.z).mul(NOISE_SIZE / 5))) as F), height = grain.w.sub(0.5) as F;
  const slope = unskew(grain.xyz.sub(0.5).mul(2) as V3).mul(body.w.mul(0.3)) as V3;
  // Vertiefungen dunkel, Erhabenes blank. Was nur aufgemalt war, bleibt als Ätzung stehen.
  const open = smoothstep(0.12, 0.88, old.ao.add(height.mul(body.w).mul(1.6)).add(spots.y.sub(0.5).mul(body.w).mul(0.9)).add(old.tone.sub(1).mul(0.4))) as F;
  const rough = body.x.add(open.oneMinus().mul(0.25)).add(spots.z.sub(0.5).mul(0.12)).sub(height.mul(0.12)).clamp(0.04, 1) as F;
  const relief = normalView.add(old.normal.sub(normalView).mul(rim.z)).add(tilt(slope).sub(normalView)).normalize() as V3;

  // Vorn hell und schmal, dahinter glüht der frische Stoff nach
  const line = smoothstep(width.negate(), 0, behind).mul(behind.max(0).div(width).negate().exp()) as F, after = smoothstep(0, width, behind).mul(behind.max(0).div(width.mul(3)).negate().exp()).mul(0.06) as F;
  const ember = glow.mul(line).add(glow.mul(glow).mul(vec3(1, 0.7, 0.5)).mul(after)).mul(rim.w).mul(front.w) as V3;
  return {
    share, pure: share.mul(body.y).mul(0.6) as F, ao: old.ao, tone: old.tone, color: blend(old.color, blend(dark, color, open), share), rough: mix(old.rough, rough, share) as F, metal: mix(old.metal, body.y, share) as F,
    normal: blend(old.normal, relief, share).normalize() as V3, emissive: (old.emissive ? old.emissive.add(ember) : ember) as V3,
  };
}
