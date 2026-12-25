// Eigene Bausteine der Szenen im Hauptspiel (docs/vertrag/szene.md, „Eigener Baustein“). Nur Daten, kein Import mit Browser oder three.
import type { BlockSpecs } from "../world/blockSpec.ts";

const share = { min: 0, max: 1, rest: 0 };
const blocks: BlockSpecs = {
  /** Licht an der Zimmertür (farewell/doorLight.ts). `open`: Tür offen, `feet`: 1 zwei stehen im Spalt, `night`: 1 dunkles Zimmer */
  tuerlicht: { room: "zimmer", story: "FA-E-41", curves: { open: share, feet: share, night: share } },
};
export default blocks;
