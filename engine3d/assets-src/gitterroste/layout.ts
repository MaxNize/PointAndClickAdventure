// Maße der Gitterroste in Metern. Die Lage der Gruben steht in `maschinenraum-huelle/layout.ts`.
export const DEPTH = 0.6;
/** Tragstäbe längs Z. Höher oder enger schließt sich das Gitter in der Standardkamera, dünner als 7 mm flimmert es. */
export const BAR = { pitch: 0.08, thick: 0.008, high: 0.02, cross: 0.14 } as const;
/** Winkelrahmen: liegt so breit auf den Bodenblechen und steht so hoch darüber. */
export const FRAME = { wide: 0.045, high: 0.004 } as const;
