// Wie Glas und Glut auf Lampen antworten: Beide sind blank und stünden sonst als grelle Flecke im Bild (library.ts).
import type { DirectionalLight, Light, NodeMaterial } from "three/webgpu";
import type { MaterialName } from "./names.ts";
import type { V3 } from "./surface.ts";

/** Weiches Licht ohne Schatten hellt nur auf, im Raum steht dort nichts. Eine blanke Scheibe spiegelte es trotzdem als grellen Fleck. */
const isFill = (light: Light) => (light as DirectionalLight).isDirectionalLight === true && !light.castShadow;

/** So viel Glanz gibt altes Glas zurück. Ganz spiegelte die streifende Sonne auf der Frontscheibe als greller Strich durch das Bild. */
const OLD_GLINT = 0.1;
export const quiet = (name: MaterialName, m: NodeMaterial): void => { if (name === "glas-alt") Object.assign(m, { ignores: isFill, lampAnswer: (color: V3) => color.mul(OLD_GLINT) as V3 }); };
/** Glut leuchtet selbst und fängt keinen Schatten. Die Sonne spiegelte sich darin durch Wand und Kessel hindurch als weißer Fleck, deshalb antwortet sie Lampen kaum. */
const EMBER_GLINT = 0.04;
export const ember = (name: MaterialName, m: NodeMaterial): void => { if (name === "leuchten-glut") Object.assign(m, { lampAnswer: (color: V3) => color.mul(EMBER_GLINT) as V3 }); };
