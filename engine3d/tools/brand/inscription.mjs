// Der Schriftzug für 3D: Umrisse und Flanken in Einheiten der Schrift, linker Rand und Grundlinie bei 0.
import { facets, outline } from "./facets.mjs";
import { extent, set } from "./set.mjs";
import { styles } from "./styles.mjs";

export function inscription(text) {
  const word = set(styles.majuskel, text), e = extent(word), shift = (p) => [p[0] - e.left, ...p.slice(1)];
  return { width: e.right - e.left, height: styles.majuskel.H, rings: word.flatMap((l) => outline(l.shapes, 0.8)).map((r) => r.map(shift)), flanks: word.flatMap((l) => facets(l.shapes)).map((f) => f.points.map(shift)) };
}
