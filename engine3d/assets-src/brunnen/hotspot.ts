import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";

/** Der Klickkörper folgt der Form: Neben Säule und Putto bleibt das Tor dahinter anklickbar. */
export const hotspotShape = (kit: Kit): BufferGeometry => kit.merge(
  kit.lathe([[0, 0], [1.04, 0], [1.04, 0.51], [0, 0.51]], { segments: 16, bevel: 0 }),
  kit.lathe([[0, 0.5], [0.15, 0.5], [0.1, 0.78], [0.31, 0.94], [0.3, 1.36], [0.32, 1.62], [0.17, 1.7], [0, 1.7]], { segments: 8, bevel: 0 }),
);
