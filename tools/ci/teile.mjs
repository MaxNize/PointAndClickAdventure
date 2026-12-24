// Aufteilung des Gate-Laufs auf die Jobs der CI (EP-01). `make ci` führt alle Schritte aus, `--teil` nur die eines Teils.
// Dass die Jobs in .github/workflows/ci.yml zusammen jeden Schritt genau einmal ausführen, prüft ci-jobs.test.mjs.
import { createHash } from "node:crypto";

const ANTEIL = /^([1-9]\d*)\/([1-9]\d*)$/;

/** Liest „2/3“. Ein unmöglicher Anteil ist ein Fehler, sonst liefe still nichts. */
export function parseAnteil(text) {
  const [, n, m] = (ANTEIL.exec(text) ?? []).map(Number);
  if (!n || n > m) throw new Error(`Anteil „${text}“ ungültig, erwartet n/m mit 1 ≤ n ≤ m`);
  return { n, m };
}

/** Anteil „n/m“ einer Liste. Der Hash hält jeden Eintrag in seinem Anteil, auch wenn andere dazukommen (Zwischenspeicher). */
export function anteilVon(list, anteil) {
  if (!anteil) return list;
  const { n, m } = parseAnteil(anteil);
  return list.filter((x) => createHash("sha256").update(x).digest().readUInt32BE(0) % m === n - 1);
}

/** Schritte eines Teils („e2e-spiel“) oder einer Gruppe („engine3d“ für alle engine3d-*), wahlweise nur ein Anteil davon. */
export function stepsOf(list, teil, anteil) {
  const mine = teil === undefined ? list : list.filter((s) => s.teil === teil || s.teil.startsWith(`${teil}-`));
  if (!mine.length) throw new Error(`Teil „${teil}“ gibt es nicht. Es gibt: ${[...new Set(list.map((s) => s.teil))].join(", ")}`);
  if (!anteil) return mine;
  parseAnteil(anteil);
  if (!mine.every((s) => s.anteilig)) throw new Error(`Teil „${teil ?? "alles"}“ lässt sich nicht aufteilen`);
  return mine.map((s) => ({ ...s, id: `${s.id} ${anteil}`, cmd: [...s.cmd, `${s.anteilOption ?? ""}${anteil}`] }));
}
