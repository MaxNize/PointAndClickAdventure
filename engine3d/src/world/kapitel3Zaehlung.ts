// Nur für Tests: Was Kapitel 3 aus den Kapiteln davor zählt. Ein umbenanntes Flag fällt sonst niemandem auf.
const numbered = (chapter: number, last: number) => Array.from({ length: last }, (_, i) => `k${chapter}.r${String(i + 1).padStart(2, "0")}.splitter`);
/** Diese Namen nie ändern: Kapitel 3 zählt sie. */
export const SPLITTERS = [...numbered(1, 8), ...numbered(2, 10), "k2.r10.teil1.splitter", ...numbered(3, 3)];
export const RESCUES = ["dominae", "fall", "fortuna", "gloria", "honor", "placere", "plus", "regina", "salus", "semper", "venia"].map((n) => `rettung.${n}`);
