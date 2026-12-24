// Aus der Materialliste einer gelieferten Figur (`materialien.json`) werden unsere Materialien und ihre dunkle Fassung. Es gilt
// eine Regel statt einer Tabelle je Figur. Ausnahmen stehen in `anpassung.json` neben der Figur.
import { FIGURE_GLOW, type MaterialName } from "../../../src/materials/names.ts";
import type { MaterialEntry, PartChange } from "./delivery.ts";
import { fail } from "./read.ts";

export type Role = {
  material: MaterialName;
  /** Dunkle Fassung (`extras.dark`): Name eines Materials, "" = unsichtbar */ dark: string;
  /** Leuchtfarbe für `leuchten-figur`, `#rrggbb` */ color?: string;
  /** Eigenleuchten in Farbe */ glow?: number;
  /** Stärke des Leuchtens im Dunkeln, Vorgabe 1 */ darkGlow?: number;
  /** Ohne Verdeckung und Schatten: Züge im Gesicht, Leuchtendes, Glas */ unshaded: boolean;
  /** Farbe der Person, sie wandert im Spiel */ own: boolean;
  /** Nur in der dunklen Fassung zu sehen */ darkOnly: boolean;
  /** Bleibt ein Netz für sich */ separate: boolean;
};

const has = (pattern: RegExp) => (name: string) => pattern.test(name);
/** Die erste passende Zeile gilt. */
const RULES: readonly (readonly [(name: string, m: MaterialEntry) => boolean, MaterialName])[] = [
  [(_, m) => m.only !== undefined, FIGURE_GLOW],
  [(_, m) => m.game === "glas" || (m.alpha ?? 1) < 0.5, "glas"],
  [(_, m) => m.alpha !== undefined, "figur-schleier"],
  [(_, m) => m.glow !== undefined || m.klar !== undefined || (m.metal ?? 0) >= 0.5, "figur-glanz"],
  [has(/^(gesicht|auge|iris|strich|lidfalte|braue|mund)$/), "figur-gesicht"],
  [has(/^haut$/), "figur-haut"],
  [has(/^(haar|bart)$/), "figur-haar"],
  [has(/leder|stiefel|schuh|sohle|holz|einband/), "figur-leder"],
  [() => true, "figur-stoff"],
];
const FACE = "gesicht";

/** Durchsichtiges (Brillengläser) glimmt im Dunkeln nur, sonst verschwände sein Rand darin. */
const DIM = 0.35;
const darkOf = (name: string, { game, leucht, alpha }: MaterialEntry): Pick<Role, "dark" | "color" | "darkGlow"> => {
  if (game !== "leuchten") return { dark: game ?? "" };
  return { dark: FIGURE_GLOW, color: leucht ?? fail("figure.role-unknown", `„${name}“ leuchtet ohne Farbe (leucht)`), ...(alpha === undefined ? {} : { darkGlow: DIM }) };
};

export function roleOf(name: string, entry: MaterialEntry | undefined, change: PartChange = { why: "" }): Role {
  const m = entry ?? fail("figure.role-unknown", `Material „${name}“ steht nicht in materialien.json`), lit = darkOf(name, m);
  return {
    material: change.material ?? RULES.find(([test]) => test(name, m))![1], ...lit, ...(change.dark === undefined ? {} : { dark: change.dark }), ...(m.glow === undefined ? {} : { glow: m.glow }),
    // Das Gesicht selbst wird verdeckt, sonst fehlte ihm dunkel der Schatten unter Haar und Hut
    unshaded: m.light !== undefined && name !== FACE, own: m.eigen !== undefined, darkOnly: m.only !== undefined, separate: change.separate === true,
  };
}

/** Teile mit gleichem Schlüssel werden ein Netz. */
const keyOf = (name: string, r: Role) => JSON.stringify([r.material, r.dark, r.color, r.glow, r.darkGlow, r.unshaded, r.own, r.darkOnly, r.separate && name]);

const BASE: Partial<Record<MaterialName, string>> = { "figur-stoff": "stoff", "figur-leder": "leder", "figur-glanz": "glanz", "figur-schleier": "schleier", "figur-haut": "haut", "figur-haar": "haar", "figur-gesicht": "gesicht", [FIGURE_GLOW]: "lichter" };
const NAMES: Record<string, string> = { "gesicht-": "zuege", "glanz-figur-hell": "metall", "stoff-figur": "stoff-dunkel", "stoff-figur-hell": "stoff-hell", "leder-figur": "leder-dunkel", "leder-figur-hell": "leder-hell", [`lichter-${FIGURE_GLOW}`]: "lichter" };
/** Name des Netzes. An ihm hängt in world3d/figurenlook/stufen.json, wie hell es dunkel ist. */
function nameOf(first: string, r: Role): string {
  if (r.separate) return first;
  const base = BASE[r.material] ?? r.material;
  return NAMES[`${base}-${r.dark}`] ?? (r.dark === FIGURE_GLOW ? `${base}-leuchtend` : base);
}

export type ImportedNet = Role & { name: string; /** Teile der Quelle */ parts: string[] };

export function netsOf(roles: ReadonlyMap<string, Role>): ImportedNet[] {
  const nets = new Map<string, ImportedNet>(), used = new Map<string, number>();
  for (const [part, role] of roles) {
    const key = keyOf(part, role), net = nets.get(key);
    if (net) { net.parts.push(part); continue; }
    const name = nameOf(part, role), times = (used.get(name) ?? 0) + 1;
    used.set(name, times);
    nets.set(key, { ...role, name: times > 1 ? `${name}-${times}` : name, parts: [part] });
  }
  return [...nets.values()];
}
