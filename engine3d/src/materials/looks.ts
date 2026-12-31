// Vom Namen eines Materials zu seinem Rezept, dazu die Regler für Leuchtendes, die je Objekt gelten.
import { Color, type Object3D } from "three/webgpu";
import { float, uniform } from "three/tsl";
import { readsMesh } from "./meshValue.ts";
import { FIGURE_GLOW, MATERIALS, SHARD, type GlowColor, type MaterialName, type SurfaceName } from "./names.ts";
import type { HallLook } from "./recipes-halls.ts";
import { glowRecipe, RECIPES } from "./recipes.ts";
import { shardLook } from "./shard.ts";
import { either } from "./recipes-stoff.ts";
import { soulGlow } from "./soul.ts";
import { cavity, hex, type F, type ParamNodes, type Surface, type V3 } from "./surface.ts";

/** Leuchtstärke je Objekt: `mesh.userData.glow = 0` aus, 1 an (Vorgabe). Braucht kein eigenes Material. */
export const glowOf = () => readsMesh(uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.glow as number | undefined) ?? 1), "glow") as unknown as F;

/** Glanz je Objekt: `mesh.userData.glint = 0` nimmt den hellen Kern weg, 1 lässt ihn (Vorgabe). Nach dem Spielstand gesetzt (world/soulTint.ts). */
const glintOf = () => readsMesh(uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.glint as number | undefined) ?? 1), "glint") as unknown as F;

const PLAIN_GLOW = new Color(MATERIALS[FIGURE_GLOW].color), parsed = new Map<string, Color>();
/** Leuchtfarbe je Objekt für `leuchten-figur`: `mesh.userData.color = "#rrggbb"`. `userData.tint` geht vor: die Farbe nach dem Spielstand (world/soulTint.ts). */
const glowColorOf = () => readsMesh(uniform(new Color()).onObjectUpdate(({ object }: { object: Object3D | null }) => {
  const hex = object?.userData.color as string | undefined, tint = object?.userData.tint as Color | undefined;
  if (tint) return tint;
  if (!hex) return PLAIN_GLOW;
  return parsed.get(hex) ?? parsed.set(hex, new Color(hex)).get(hex)!;
}), "color", "tint") as unknown as V3;

/** Splitter (shard.ts): eigenes Programm, das nur entsteht, wenn ein Asset es nennt. */
const shard = (s: Surface) => shardLook(s, glowOf());
/** Aussehen eines Materials. Leuchtendes in eigener Farbe hält im neuen Stoff seinen Ton (soul.ts). */
export function lookOf(name: MaterialName, s: Surface, params: ParamNodes): HallLook {
  if (name === FIGURE_GLOW) {
    const color = glowColorOf(), glow = glowOf(), glint = glintOf();
    return either(soulGlow(color, glow, glint), glowRecipe(color, glow, glint)(s, params));
  }
  if (name.startsWith("leuchten-")) return glowRecipe(name.slice(9) as GlowColor, glowOf())(s, params);
  return (name === SHARD ? shard : RECIPES[name as Exclude<SurfaceName, "schnitt">])(s, params);
}

/** Messschalter `muster=aus`: nur Grundton, Rauheit und Metall. Glas, Leuchtendes und Unbeleuchtetes behalten ihr Rezept ohne Rauschen. */
export function flatten(look: HallLook, name: MaterialName, ao: F): HallLook {
  if (look.unlit || look.opacity || look.emissive) return look;
  const { color, rough, metal } = MATERIALS[name];
  return { color: hex(color).mul(cavity(look.ao ?? ao)) as V3, rough: float(rough) as F, metal: float(metal) as F, ...(look.ao ? { ao: look.ao } : {}), ...(look.both ? { both: true } : {}), ...(look.ownTone ? { ownTone: true } : {}) };
}
