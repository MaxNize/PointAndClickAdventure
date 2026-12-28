/** Aufgabe und Namen */
export type Credit = readonly [what: string, names: readonly string[]];
/** Wer mitgewirkt hat. Solange hier kein Name steht, gibt es den Menüpunkt „Mitwirkende“ nicht. Namen nur mit Zustimmung der Person. */
export const CREDITS: readonly Credit[] = [];
/** Nur Aufgaben, zu denen es einen Namen gibt */
export const named = (credits: readonly Credit[]): readonly Credit[] => credits.filter(([, names]) => names.length > 0);
