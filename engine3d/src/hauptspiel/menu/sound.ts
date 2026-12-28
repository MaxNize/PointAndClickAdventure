/** Schalter neben der Lautstärke. „Musik“ fehlt, solange kein Raum welche hat: Der Schalter täte nichts. */
export const SWITCHES: readonly { key: "music" | "muted"; label: string }[] = [{ key: "muted", label: "Alles stumm" }];
/** Probeton des Reglers: der Klang, mit dem im Rezeptbuch ein Trank klar wird (features/sound/blocks/buch.ts) */
export const PROBE = { block: "trank-klar", gain: 0.8 } as const satisfies { block: string; gain: number };
