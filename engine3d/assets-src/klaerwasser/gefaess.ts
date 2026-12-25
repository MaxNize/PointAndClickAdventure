// Gemeinsames der beiden Fläschchen auf dem Prüfungstisch: Glaswand, Inneres als Flüssigkeit, Klickkörper. Das Innere ist
// das ganze Gefäß bis in den Hals: Wie hoch es steht, sagt `fill` in world3d/pruefungssaal/effekte.json (docs/fluessigkeit.md).
import type { Group, Object3D } from "three";
import type { GlowName } from "../../src/materials/names.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

export type Flask = {
  /** Außenprofil [r, y] vom Boden bis unter die Lippe. */ line: readonly V2[];
  /** Halsradius außen und Oberkante. */ neck: number; top: number;
  /** Bis hierher reicht das Innere. */ brim: number;
  inside: GlowName;
  /** Teile an der Flasche, die sich mit ihr bewegen. */ extras: Object3D[];
};
/** Glasdicke an der Wand und am Boden */
const WALL = 0.0035, FLOOR = 0.007, GLOW = 0.5;
/** Klickkörper wie im Graukasten: Bauch und Hals. */
export const CLICK = { klaerwasser: [[0.2, 0.24, 0.2], [0.07, 0.12, 0.07]], bindeleim: [[0.2, 0.18, 0.2], [0.07, 0.2, 0.07]] } as const satisfies Record<string, readonly V3[]>;

export function flask(kit: Kit, id: keyof typeof CLICK, { line, neck, top, brim, inside, extras }: Flask): Group {
  const smoothLine = kit.curve(line, 5), lip: V2[] = [[neck + 0.0055, top - 0.007], [neck + 0.0075, top - 0.003], [neck + 0.0045, top], [neck - 0.001, top - 0.001], [neck - WALL, top - 0.006], [neck - WALL, top - 0.05]];
  // Die Innenwand läuft bis auf die Achse. Endete das Profil im Hals, schlösse `lathe` es mit einem Trichter quer durch den Trank.
  const wall = smoothLine.filter(([, y]) => y > FLOOR && y < top - 0.05).map(([r, y]): V2 => [Math.max(0.001, r - WALL), y]).reverse(), foot: V2[] = [[wall[wall.length - 1]![0] * 0.97, FLOOR], [0, FLOOR]];
  const glass = kit.paint(kit.lathe([[0, 0], ...smoothLine, ...lip, ...wall, ...foot], { segments: 64, bevel: 0, crease: 55 }), { dirt: 0.12 });
  // Staub am Fuß, Fingerabdrücke am Hals
  kit.paint(glass, { dirt: 0.5, where: ([x, y, z]) => 0.7 * Math.exp(-y / 0.012) + 0.5 * Math.max(0, kit.noise(x * 70, y * 90, z * 70) - 0.55) });
  glass.userData.painted = true;
  const body = smoothLine.filter(([, y]) => y > FLOOR && y < brim).map(([r, y]): V2 => [Math.max(0.001, r - WALL), y]), pool = kit.lathe([[0, FLOOR], [body[0]![0] * 0.97, FLOOR], ...body, [neck - WALL, brim], [0, brim]], { segments: 56, bevel: 0, crease: 45 });
  pool.userData.painted = true;
  // Gedämpft: Mit voller Stärke überstrahlt der Trank seine Schlieren und sieht flach aus
  const drink = kit.mesh(pool, inside); drink.userData.glow = GLOW;
  const [belly, throat] = CLICK[id], block = ([w, h, d]: V3, y: number) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [0, y + h / 2, 0] });
  return kit.group(
    kit.pivot(`${id}-glas`, [0, 0, 0], kit.mesh(glass, "glas"), kit.pivot(`${id}-trank`, [0, 0, 0], drink), ...extras),
    kit.hotspot(`hotspot-${id}`, kit.merge(block(belly, 0), block(throat, belly[1]))),
  );
}
