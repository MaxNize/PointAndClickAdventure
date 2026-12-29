// Leder, Messing und Licht am Brett (FA-E-62). Die Stücke bewegen sich, das gebackene Licht des Zimmers trifft sie deshalb nicht: Sie
// haben eigene Lampen, die nur sie und das Leder sehen. Schatten rechnet das Leder selbst aus dem Umriss der Stücke, ohne Schattenkarte:
// Er flimmert nicht und wird mit der Höhe größer und blasser.
import { Color, HemisphereLight, Matrix4, SpotLight, Vector4, type Group, type Mesh, type MeshStandardNodeMaterial, type Node, type NodeMaterial, type Object3D, type WebGPURenderer } from "three/webgpu";
import { abs, float, length, lights, max, min, mix, mrt, output, pmremTexture, positionWorld, smoothstep, uniform, uniformArray, vec2, vec4, velocity } from "three/tsl";
import { createLibrary } from "../../../materials/library.ts";
import { detail, place, type V3 } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { Slot } from "./layout.ts";
import { tan } from "./leather.ts";
import type { Pose } from "./motion.ts";
import { mirrorOf } from "./shine.ts";
import { createTrail } from "./trail.ts";

/**
 * Lampe links hinten. So tief, dass ihr Spiegelbild im Schaft jenseits des Leders läge: Sonst glüht der halbe Schlüssel. Die Schatten
 * fallen nach rechts vorn, `CAST` je Meter Höhe.
 */
const LAMP = [-0.4, 0.56, -0.64] as const, CAST = [0.55, 0.75] as const;
/** So weit (m) fällt der Schatten der Kante in einen Platz, von der Lampe weg */
const SUNK = [0.0024, 0.0034] as const;
const FULL = { lamp: 10.5, rim: 0.6, sky: 0.3 };
/** Darüber wird Messing nur noch langsam heller und bleibt unter `KNEE + ROOM`. Bei 0,95 finge es an zu leuchten (Schwelle der Bildkette). */
const KNEE = 0.6, ROOM = 0.36, /** Alt und stumpf: So viel vom Licht wirft es zurück. */ DULL = 0.62;
type F = Node<"float">; type Four = ReturnType<typeof vec4>; type Two = ReturnType<typeof vec2>;

/** Altes Messing, von vielen Händen stumpf: breite, ruhige Glanzkanten statt Flecken */
const brassRough = () => detail(place.mul(5) as V3).x.sub(0.5).mul(0.16).add(0.3) as unknown as F;

export function createLook(renderer: WebGPURenderer, group: Group, { pieces, mat, column }: BoardLook, count: number) {
  const blobs = Object.entries(pieces).flatMap(([id, { outline }]) => outline.map(([a, b, c, d, r]) => ({ id, from: [a, b] as const, to: [c, d] as const, r })));
  const lamp = new SpotLight(new Color("#ffd2a0"), 0, 0, 0.26, 1, 1.6), rim = new SpotLight(new Color("#c2d2ff"), 0, 0, 0.5, 1, 1.6), sky = new HemisphereLight(new Color("#8f93b8"), new Color("#2a1c18"), 0);
  lamp.position.set(...LAMP); lamp.target.position.set(-0.01, 0, 0.005); rim.position.set(0.5, 0.4, -0.5);
  const rig = [lamp, lamp.target, rim, rim.target, sky], library = createLibrary({ lights: lights([lamp, rim, sky]) }), mirror = mirrorOf(renderer);
  const toLocal = uniform(new Matrix4()), glare = uniform(0.2);
  const lines = uniformArray(blobs.map(() => new Vector4())), sizes = uniformArray(blobs.map(() => new Vector4())), slots = uniformArray(Array.from({ length: count }, () => new Vector4())), trail = createTrail(Object.keys(pieces));

  /** Licht, das am Leder ankommt, 1 ohne Stück darüber. Zwei Teile: der Schatten der Lampe und das Dunkel ringsum, wo das Stück aufliegt. */
  const shade = (p: Two) => {
    let cast: F = float(1), touch: F = float(1);
    blobs.forEach((_, i) => {
      const line = lines.element(i) as unknown as Four, size = sizes.element(i) as unknown as Four, ab = line.zw.sub(line.xy);
      const off = (at: Two) => { const pa = p.sub(at), k = pa.dot(ab).div(ab.dot(ab).max(1e-9)).clamp(0, 1); return length(pa.sub(ab.mul(k))).sub(size.x); };
      const shift = size.w.mul(vec2(...CAST)) as unknown as Two;
      cast = min(cast, mix(float(1).sub(size.z), 1, smoothstep(size.y.mul(-0.8), size.y, off(line.xy.add(shift) as unknown as Two)))) as F;
      touch = min(touch, mix(float(1).sub(size.z.mul(0.75)), 1, smoothstep(-0.002, size.y.mul(1.2).add(0.004), off(line.xy as unknown as Two)))) as F;
    });
    return cast.mul(touch) as F;
  };
  /**
   * Plätze, ins Leder gedrückt, alle gleich: dunkle Fuge ringsum, innen etwas tiefer. An der Kante zur Lampe liegt Schatten, die Wand
   * gegenüber fängt ein wenig Licht. Der unter der Hand wird heller, egal ob das Stück dorthin gehört.
   */
  const frames = (p: Two) => {
    let mark: F = float(1);
    for (let i = 0; i < count; i++) {
      const s = slots.element(i) as unknown as Four;
      const off = (at: Two) => { const q = abs(at.sub(vec2(0, s.x))).sub(vec2(column.wide / 2 - 0.002, s.y.sub(0.0035))); return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(0.002) as F; };
      const d = off(p), lampward = off(p.sub(vec2(...SUNK)) as unknown as Two), away = off(p.add(vec2(...SUNK)) as unknown as Two);
      const seam = smoothstep(0.0024, 0.0008, abs(d)), inside = smoothstep(0.0008, -0.0012, d), shadow = smoothstep(-0.0022, 0.0012, lampward).mul(inside), lit = smoothstep(-0.0006, 0.0014, away).mul(smoothstep(0.0032, 0.0016, abs(d.sub(0.0008))));
      mark = mark.mul(seam.mul(0.85).oneMinus()).mul(shadow.mul(0.6).oneMinus()).mul(lit.mul(1.2).add(1)).mul(inside.mul(s.z.mul(1.1).sub(0.42)).add(1)) as F;
    }
    return mark;
  };

  const dress = (root: Object3D) => {
    library.apply(root);
    root.traverse((o) => { const m = (o as Mesh).material as NodeMaterial | undefined; if (m) m.envNode = pmremTexture(mirror.texture).mul(glare) as unknown as NodeMaterial["envNode"]; });
    const flat = toLocal.mul(vec4(positionWorld, 1)).xz as unknown as Two, leather = library.get("leder"), brass = library.get("messing") as MeshStandardNodeMaterial;
    tan(leather, mat, shade(flat).mul(frames(flat)) as F);
    leather.envNode = null;
    leather.mrtNode = mrt({ velocity: vec4(velocity.xy, trail.mask(flat).mul(0.9), 1) });
    // Alle drei Farben gleich stauchen, sonst würde helles Messing zitronengelb.
    const metal = output.rgb.mul(DULL), top = max(metal.r, max(metal.g, metal.b)).max(1e-4), over = top.sub(KNEE).max(0), eased = min(top, KNEE).add(over.mul(ROOM).div(over.add(ROOM)));
    brass.outputNode = vec4(metal.mul(eased.div(top)), output.a) as unknown as NodeMaterial["outputNode"];
    library.params("messing").tint.value.set(0.78, 0.86, 0.74);
    brass.roughnessNode = brassRough();
  };
  return {
    library, dress,
    /** Lampen, sie gehören neben die Szene (`stage.lamps`) */ rig,
    /** `near`: 0 in der weiten Ansicht, 1 am Tisch. `here`: Stücke, die auf dem Tisch liegen. */
    update(dt: number, poses: ReadonlyMap<string, Pose>, at: readonly Slot[], target: string | undefined, near: number, here: ReadonlySet<string>) {
      trail.update(dt, poses);
      toLocal.value.copy(group.matrixWorld).invert();
      const k = 0.3 + 0.7 * near;
      lamp.intensity = FULL.lamp * k; rim.intensity = FULL.rim * k; sky.intensity = FULL.sky * k; glare.value = 0.35 + 0.35 * near;
      blobs.forEach(({ id, from, to, r }, i) => {
        const { x, z, y, angle } = poses.get(id)!, [c, s] = [Math.cos(angle), Math.sin(angle)];
        // Im Uhrzeigersinn von oben, y des Umrisses zeigt nach -z
        const put = ([u, v]: readonly [number, number]) => [x + u * c + v * s, z + u * s - v * c] as const;
        (lines.array![i] as Vector4).set(...put(from), ...put(to));
        (sizes.array![i] as Vector4).set(r + y * 0.1, 0.004 + y * 0.34, !here.has(id) ? 0 : 0.94 / (1 + y * 20), 0.0125 + y);
      });
      at.forEach((s, i) => (slots.array![i] as Vector4).set(s.z, s.long / 2, s.id === target ? 1 : 0, 0));
    },
    dispose() { library.dispose(); mirror.dispose(); for (const l of rig) l.removeFromParent(); },
  };
}
