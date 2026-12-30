// Licht und Oberflächen am Brett (FA-E-62): Messing auf Leder oder Papier (paper.ts). Die Stücke bewegen sich, das gebackene Licht des
// Zimmers trifft sie deshalb nicht: Sie haben eigene Lampen, die nur sie und die Unterlage sehen. Schatten: shade.ts, Plätze: slots.ts.
import { Color, HemisphereLight, Matrix4, SpotLight, type Group, type LightsNode, type Mesh, type MeshStandardNodeMaterial, type Node, type NodeMaterial, type Object3D, type WebGPURenderer } from "three/webgpu";
import { lights, max, min, mrt, output, pmremTexture, positionWorld, uniform, vec4, velocity } from "three/tsl";
import { createLibrary } from "../../../materials/library.ts";
import { detail, place, type V3 } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { Slot } from "./layout.ts";
import { tan } from "./leather.ts";
import type { Pose } from "./motion.ts";
import { createPaper } from "./paper.ts";
import { createShade, type Two } from "./shade.ts";
import { mirrorOf } from "./shine.ts";
import { createSlots } from "./slots.ts";
import { createTrail } from "./trail.ts";

/** Lampe links hinten. So tief, dass ihr Spiegelbild im Schaft jenseits des Leders läge: Sonst glüht der halbe Schlüssel. */
const LAMP = [-0.4, 0.56, -0.64] as const;
/** Papier ist viel heller als Leder: Seine Lampe ist schwächer und kühler, sonst leuchtete das Blatt im dunklen Raum. */
const FULL = {
  messing: { lamp: 10.5, rim: 0.6, sky: 0.3, tint: "#ffd2a0" },
  papier: { lamp: 2.3, rim: 0.25, sky: 0.2, tint: "#dce8ff" },
};
/** Darüber wird Messing nur noch langsam heller und bleibt unter `KNEE + ROOM`. Bei 0,95 finge es an zu leuchten (Schwelle der Bildkette). */
const KNEE = 0.6, ROOM = 0.36, /** Alt und stumpf: So viel vom Licht wirft es zurück. */ DULL = 0.62;
type F = Node<"float">;

/** Altes Messing, von vielen Händen stumpf: breite, ruhige Glanzkanten statt Flecken */
const brassRough = () => detail(place.mul(5) as V3).x.sub(0.5).mul(0.16).add(0.3) as unknown as F;

type Skin = { dress(root: Object3D, sheet: Object3D): void; /** Spiegelung heller, je näher man ist */ shine?(near: number): void; dispose(): void };

/** Messing auf Leder. `light`: was Schatten und Plätze auf dem Leder übrig lassen, `trail`: Spur der Stücke darauf. */
function createBrass(renderer: WebGPURenderer, lights: LightsNode, mat: BoardLook["mat"], light: F, trail: F): Skin {
  const library = createLibrary({ lights }), mirror = mirrorOf(renderer), glare = uniform(0.2);
  return {
    dress(root: Object3D) {
      library.apply(root);
      root.traverse((o) => { const m = (o as Mesh).material as NodeMaterial | undefined; if (m) m.envNode = pmremTexture(mirror.texture).mul(glare) as unknown as NodeMaterial["envNode"]; });
      const leather = library.get("leder"), brass = library.get("messing") as MeshStandardNodeMaterial;
      tan(leather, mat, light);
      leather.envNode = null;
      leather.mrtNode = mrt({ velocity: vec4(velocity.xy, trail.mul(0.9), 1) });
      // Alle drei Farben gleich stauchen, sonst würde helles Messing zitronengelb.
      const metal = output.rgb.mul(DULL), top = max(metal.r, max(metal.g, metal.b)).max(1e-4), over = top.sub(KNEE).max(0), eased = min(top, KNEE).add(over.mul(ROOM).div(over.add(ROOM)));
      brass.outputNode = vec4(metal.mul(eased.div(top)), output.a) as unknown as NodeMaterial["outputNode"];
      library.params("messing").tint.value.set(0.78, 0.86, 0.74);
      brass.roughnessNode = brassRough();
    },
    shine(near: number) { glare.value = 0.35 + 0.35 * near; },
    dispose() { library.dispose(); mirror.dispose(); },
  };
}

export function createLook(renderer: WebGPURenderer, group: Group, look: BoardLook, count: number) {
  const paper = look.material === "papier", full = FULL[look.material ?? "messing"];
  const lamp = new SpotLight(new Color(full.tint), 0, 0, 0.26, 1, 1.6), rim = new SpotLight(new Color("#c2d2ff"), 0, 0, 0.5, 1, 1.6), sky = new HemisphereLight(new Color("#8f93b8"), new Color("#2a1c18"), 0);
  lamp.position.set(...LAMP); lamp.target.position.set(-0.01, 0, 0.005); rim.position.set(0.5, 0.4, -0.5);
  const rig = [lamp, lamp.target, rim, rim.target, sky], own = lights([lamp, rim, sky]) as unknown as LightsNode, toLocal = uniform(new Matrix4());
  const shade = createShade(look), slots = createSlots(look, count), trail = createTrail(look.pieces);
  const local = toLocal.mul(vec4(positionWorld, 1)), flat = local.xz as unknown as Two, level = local.y as F, light = shade.light(flat).mul(slots.marks(flat)) as F;
  const skin: Skin = paper ? createPaper(own, { mat: { light, trail: trail.mask(flat) }, piece: { light: shade.light(flat, level), trail: trail.mask(flat, level) } }) : createBrass(renderer, own, look.mat, light, trail.mask(flat));
  return {
    /** `sheet`: die Unterlage in `root` */
    dress(root: Object3D, sheet: Object3D) { skin.dress(root, sheet); },
    /** Die eigenen Lampen als Knoten, für den Leim */ lights: own,
    /** Lampen, sie gehören neben die Szene (`stage.lamps`) */ rig,
    /** `near`: 0 in der weiten Ansicht, 1 am Tisch, ohne Angabe liegt die Unterlage gar nicht da. `here`: Stücke, die auf dem Tisch liegen. */
    update(dt: number, poses: ReadonlyMap<string, Pose>, at: readonly Slot[], target: string | undefined, near: number | undefined, here: ReadonlySet<string>) {
      trail.update(dt, poses);
      toLocal.value.copy(group.matrixWorld).invert();
      const k = near === undefined ? 0 : 0.3 + 0.7 * near;
      lamp.intensity = full.lamp * k; rim.intensity = full.rim * k; sky.intensity = full.sky * k;
      skin.shine?.(near ?? 0);
      shade.update(poses, here); slots.update(at, target);
    },
    dispose() { skin.dispose(); for (const l of rig) l.removeFromParent(); },
  };
}
