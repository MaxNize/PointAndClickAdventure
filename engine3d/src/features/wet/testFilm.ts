// Nur für Tests: Nässe je Bildpunkt ohne die Abdrücke, die in der Karte daneben stehen.
import type { WetMap } from "./paint.ts";

export const filmOf = ({ data }: Pick<WetMap, "data">): Uint8Array => data.filter((_, i) => i % 2 === 0);
