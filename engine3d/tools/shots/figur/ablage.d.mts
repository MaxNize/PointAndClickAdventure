/** Was der Aufnahme fehlt, als Satz mit dem Befehl, der es behebt. `undefined`: alles da */
export function missing(ids: readonly string[], root?: string): string | undefined;
/** Freier Name `<name>.png`, sonst mit Nummer */
export function freeName(dir: string, name: string): string;
/** Eine der Ansichten aus `views`. Ein Tippfehler bricht mit `shots.view-unknown` ab und nennt alle, die es gibt. */
export function knownView<T>(name: string, views: Readonly<Record<string, T>>): T;
