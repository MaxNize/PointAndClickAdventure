// Leuchtfarbe nach Spielstand (docs/vertrag/figur.md, „Leuchtfarbe nach Spielstand“): Alles, was mitwechseln soll, muss es auch können.
import type { FigureSpec } from "../../src/world/characterRig.ts";
import { FIGURE_GLOW, MATERIAL_PREFIX } from "../../src/materials/names.ts";
import type { Figure } from "./figure.ts";
import { report, type Findings } from "./figureFindings.ts";

/** Im Spiel ist die Figur dunkel, dort gilt `extras.dark` vor dem Material des Netzes. `keep` nimmt aus, was immer gleich leuchtet. */
export function checkSouls({ meshes }: Pick<Figure, "meshes">, { acquaintance }: Pick<FigureSpec, "acquaintance">): Findings {
  if (!acquaintance?.souls) return report();
  const look = ({ userData, material }: Figure["meshes"][number]) => (userData.dark as string | undefined) ?? (material as { name: string }).name.replace(MATERIAL_PREFIX, "");
  const fixed = meshes.filter((m) => look(m).startsWith("leuchten-") && look(m) !== FIGURE_GLOW && !acquaintance.keep?.includes(m.name));
  return report({ errors: fixed.map((m) => `figure.soul-fixed: Netz „${m.name}“ leuchtet in einer Farbe der Palette (${look(m)}) und bliebe bei einem Wechsel stehen. Nimm ${FIGURE_GLOW} mit extras.color oder trag es unter keep ein`) });
}
