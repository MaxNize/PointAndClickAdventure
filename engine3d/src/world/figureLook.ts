// Zwei Aussehen aus einer GLB: farbig und dunkel (nur Vita). Die Materialien `figur-*` können beides, dort
// stellt ein Regler um. Wo Dunkel ein anderes Material verlangt (`extras.dark` am Netz), steht von Anfang an ein zweites,
// ausgeblendetes Netz mit derselben Form und demselben Skelett. Beide werden beim Laden übersetzt (warmup.ts nimmt auch
// Ausgeblendetes) und bekommen die Spiegelung des Raums, deshalb stockt das Umschalten nicht.
import { MeshBasicMaterial, SkinnedMesh, type Object3D } from "three/webgpu";
import type { Library } from "../materials/library.ts";
import { FIGURE_COLORS, isMaterialName, MATERIAL_PREFIX, type FigureColorName } from "../materials/names.ts";
import { fullName } from "./assets.ts";

export type Look = "farbig" | "dunkel";
export type FigureLook = { readonly look: Look; set(look: Look): void };

/** Teil der GLB, das nur zur dunklen Fassung gehört (Augen und Wangen glimmen) */
const DARK_ONLY = "part:nur-dunkel";
/** Metall und Leder an Figuren ohne eigene Angabe. Dunkel haben sie den hellen Ton der Figur, Leuchtendes und Glas bleiben. */
const PLAIN = /^(?!figur|leuchten|glas)/, PLAIN_DARK = "figur-hell";
const isFigureColor = (name: string): name is FigureColorName => (FIGURE_COLORS as readonly string[]).includes(name);

const darkOf = ({ userData, material }: SkinnedMesh): string | undefined =>
  typeof userData.dark === "string" ? userData.dark : PLAIN.test((material as { name: string }).name.replace(MATERIAL_PREFIX, "")) ? PLAIN_DARK : undefined;

/** Angaben des dunklen Netzes. Stärke des Leuchtens und Name gehören zum farbigen. `darkGlow`: eigene Stärke im Dunkeln, etwa für Brillengläser */
const darkData = (userData: Record<string, unknown>): Record<string, unknown> => ({
  ...Object.fromEntries(Object.entries(userData).filter(([key]) => !["dark", "glow", "darkGlow", "name"].includes(key))),
  ...(typeof userData.darkGlow === "number" ? { glow: userData.darkGlow } : {}),
});

/**
 * Vor `stage.prepare` aufrufen: Die zweiten Netze tragen noch Platzhalter wie in der GLB. `undefined`, wenn die Figur nur ein
 * Aussehen hat. Der Regler gilt für alle Figuren der Bibliothek, Vita als Spielfigur und als Gast sehen also immer gleich aus.
 */
export function createFigureLook(root: Object3D, library: Library): FigureLook | undefined {
  const light: Object3D[] = [], dark: Object3D[] = [], recipes = new Set<FigureColorName>(), meshes: SkinnedMesh[] = [];
  root.traverse((o) => {
    if (fullName(o) === DARK_ONLY) dark.push(o);
    if ((o as SkinnedMesh).isSkinnedMesh && darkOf(o as SkinnedMesh) !== undefined) meshes.push(o as SkinnedMesh);
  });
  if (!meshes.length) return undefined;
  for (const mesh of meshes) {
    const own = (mesh.material as { name: string }).name.replace(MATERIAL_PREFIX, ""), to = darkOf(mesh)!;
    if (isFigureColor(own)) recipes.add(own);
    // `figur` und `figur-hell` wählen am Rezept nur den Ton
    if (to === own || (isFigureColor(own) && to.startsWith("figur"))) continue;
    if (dark.some((d) => d === mesh.parent)) continue;
    light.push(mesh);
    if (to === "") continue;
    if (!isMaterialName(to)) throw new Error(`figure.dark-unknown: Netz „${mesh.name}“ verlangt dunkel das Material „${to}“, das gibt es nicht`);
    const twin = new SkinnedMesh(mesh.geometry, new MeshBasicMaterial({ name: MATERIAL_PREFIX + to }));
    twin.name = `${mesh.name}-dunkel`;
    twin.userData = darkData(mesh.userData);
    twin.bind(mesh.skeleton, mesh.bindMatrix);
    twin.frustumCulled = mesh.frustumCulled;
    mesh.parent!.add(twin);
    dark.push(twin);
  }
  let look: Look = "farbig";
  const show = () => { for (const o of light) o.visible = look === "farbig"; for (const o of dark) o.visible = look === "dunkel"; };
  show(); // Den Regler teilen alle Figuren, und bis eine neue eingekleidet ist, laufen Bilder. Ihn stellt deshalb erst `set`.
  return {
    get look() { return look; },
    set(next) {
      look = next;
      for (const name of recipes) library.params(name).dark.value = next === "dunkel" ? 1 : 0;
      show();
    },
  };
}
