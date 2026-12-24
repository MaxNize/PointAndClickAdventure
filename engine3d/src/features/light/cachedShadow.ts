// Schattenplatz, der ruhende Teile nur bei Änderung neu zeichnet. Was gezeichnet wird, entscheidet render/shadowCache.ts.
import type { ShadowLamp } from "./borrowedShadow.ts";
import { SlotShadowNode, type MapJob } from "./slotShadow.ts";
import { createShadowCache } from "../../render/shadowCache.ts";

export class CachedShadowNode extends SlotShadowNode {
  private readonly store = createShadowCache();
  /** Beim nächsten Bild zeichnet diese Karte alles neu. Für alle auf einmal: `invalidateShadows` (render/shadowCache.ts). */
  invalidate(): void { this.store.invalidate(); }
  protected override drawMap(job: MapJob, from: ShadowLamp): void { this.store.draw({ ...job, matrix: from.shadow.matrix }); }
}
