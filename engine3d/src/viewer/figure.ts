// Figuren im Betrachter: derselbe characterRig wie im Spiel. Die Zeit lässt sich anspringen, dafür läuft die Figur jedes
// Mal ein Stück vor, bis der Stoff eingeschwungen ist.
import { Vector3 } from "three/webgpu";
import type { Library } from "../materials/library.ts";
import type { LiquidShape } from "../materials/liquid.ts";
import type { GlowName } from "../materials/names.ts";
import { createCharacterRig, figureSchema } from "../world/characterRig.ts";
import type { FigureLiquids } from "../world/figureLiquids.ts";
import type { ViewerAsset } from "./asset.ts";
import type { LiquidMode, ViewerOptions } from "./options.ts";

/** Der Vorrat, im Entwicklungsserver auch die Figuren, die nur ein Spiel hat. Ein Build nennt sie nicht. Der Vorrat steht zuletzt und geht vor. */
const specs = { ...(import.meta.env.DEV ? import.meta.glob("/*/world3d/figuren/*.json", { eager: true, import: "default" }) : {}), ...import.meta.glob("/world3d/figuren/*.json", { eager: true, import: "default" }) };
const FRAME = 1 / 60, WARM = 1.6;

/** Stellt die Flüssigkeiten einer Figur um. Die Netze tragen schon Oberflächen, `library.apply` lief vor dem Rig. */
export function liquidSwitch(liquids: FigureLiquids, library: Library): (mode: LiquidMode) => void {
  const plain = new Map(liquids.list.map((l) => [l.mesh, l.mesh.material as { name: string }]));
  return (mode) => {
    liquids.on = mode !== "alt";
    for (const [mesh, before] of plain) mesh.material = (mode === "neu" ? library.liquid(before.name as GlowName, mesh.userData.liquid as LiquidShape) : before) as typeof mesh.material;
  };
}

/** `undefined`, wenn es für das Asset keine Angaben gibt. */
export function createFigurePoser(asset: ViewerAsset, library: Library): ((o: ViewerOptions, seconds: number) => void) | undefined {
  const id = asset.root.children[0]?.name || asset.root.name, spec = Object.entries(specs).find(([path]) => path.endsWith(`/${id}.json`) || asset.names.includes(path.slice(path.lastIndexOf("/") + 1, -5)))?.[1];
  if (!spec) return undefined;
  const rig = createCharacterRig(asset.root, asset.clips, figureSchema.parse(spec));
  const setLiquid = liquidSwitch(rig.liquids, library);
  let last = "", at = 0;
  return (o, seconds) => {
    const key = JSON.stringify([o.clip, o.look, o.reach, o.liquid]), clip = asset.clips.find((c) => c.name === o.clip);
    if (!clip) throw new Error(`Kein Clip „${o.clip}“. Es gibt: ${asset.clips.map((c) => c.name).join(", ")}`);
    setLiquid(o.liquid);
    const run = (time: number) => { const n = Math.max(1, Math.ceil(time / FRAME)); for (let i = 0; i < n; i++) rig.update(time / n); };
    if (key === last && seconds >= at && seconds - at < 0.2) { rig.update(seconds - at); at = seconds; return; }
    const stride = (clip.userData.stride as number | undefined) ?? 0;
    rig.springs.wind.set(0, 0, -stride / clip.duration);
    rig.lookAt(o.look && new Vector3(...o.look));
    rig.settle();
    if (o.reach) { rig.play("idle", { fade: 0, restart: true }); rig.update(0); run(WARM); rig.reach(new Vector3(...o.reach)); if (seconds > 0) run(seconds); } else {
      rig.play(clip.name, { fade: 0, restart: true });
      rig.update(0);
      run(seconds + Math.ceil(WARM / clip.duration) * clip.duration);
    }
    last = key; at = seconds;
  };
}
