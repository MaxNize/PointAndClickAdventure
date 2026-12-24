// Maße der Schautafel in Metern, ohne three. `tafel.test.ts` vergleicht sie mit Grundriss, Deckenrohr und Rätsel.
import { EYE, HANGERS, PIPE } from "../rohre-maschinenraum/layout.ts";

/** Ort in world3d (Einheiten 1460, 26) und Umriss aus dem Grundriss. */
export const AT = { x: 7.3, z: 0.13 } as const;
export const SIZE = { w: 1.2, low: 1.9, top: 2.98, d: 0.046 } as const;
/** Aufhängung raumlokal: Ösen am Deckenrohr. Die Tafel hängt senkrecht darunter, 8 cm weiter vorn als im Grundriss. */
export const HANG = { y: EYE, z: PIPE.z - AT.z, x: HANGERS.map((x) => x - AT.x) } as const;
/** Die drei Hebel der Bedingung: So stehen sie auf der Tafel, so lösen sie das Rätsel. */
export const LEVERS = [
  { letter: "A", flag: "maschinenraum.hebel-a", x: -0.4, up: true },
  { letter: "B", flag: "maschinenraum.hebel-b", x: -0.055, up: true },
  { letter: "C", flag: "maschinenraum.hebel-c", x: 0.41, up: false },
] as const;
/** Mitten der Zeichen dazwischen. */
export const LINKS = { and: -0.2275, and2: 0.105, not: 0.262 } as const;
export const ROWS = { rule: 2.752, levers: 2.437, result: 2.095 } as const;
