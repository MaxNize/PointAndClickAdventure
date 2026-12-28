/** Schalter neben der Lautstärke. „Musik“ fehlt, solange kein Raum welche hat: Der Schalter täte nichts. */
export const SWITCHES: readonly { key: "music" | "muted"; label: string }[] = [{ key: "muted", label: "Alles stumm" }];
/** Probeton des Reglers: der Klang, mit dem im Rezeptbuch ein Trank klar wird (features/sound/blocks/buch.ts). Lauter als dort, denn danach stellt man das ganze
    Spiel ein: Er klingt so laut wie ein Raum, in dem viel zu hören ist (-23 bis -30 dB im Mittel bei 70 %, tools/check/soundTour.mjs). */
export const PROBE = { block: "trank-klar", gain: 2 } as const satisfies { block: string; gain: number };
