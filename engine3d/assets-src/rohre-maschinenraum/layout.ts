// Maße der Rohrleitungen in Metern raumlokal, ohne three. `rohre.test.ts` vergleicht sie mit Grundriss, Schaltsäule und Hülle.
/** Deckenrohr: Achse y, z und Radius. Kommt bei `from` aus der Rückwand und geht rechts in das Wandrohr über. */
export const PIPE = { y: 3.64, z: 0.21, r: 0.085, from: 4.36, bend: 0.13 } as const;
export const LEFT = { x: 0.19, z: 0.21, r: 0.08 } as const;
/** Rechtes Wandrohr. Es endet am Deckenrohr: Weiter oben steckte es im Hauptträger. */
export const RIGHT = { x: 9.41, z: 0.54 } as const;
/** Hier mündet die Zuleitung der Schaltsäule. */
export const FEED = 6.54;
export const GAUGE = { x: 5.91, y: 3.24, r: 0.15 } as const;
/** Schellen mit Öse, an ihnen hängt die Schautafel. */
export const HANGERS = [6.79, 7.81] as const, EYE = 3.525;
export const FLANGES = [5.3, 7.3, 8.75] as const;
