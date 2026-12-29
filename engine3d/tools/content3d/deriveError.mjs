// Gemeinsames der Ableitung von content3d/: Fehler mit stabilem Code, Punkte und der Vergleich von Namen mit dem Grundriss.
/** Abbruch mit stabilem Code, `${code} ${datei}: ${meldung}`. */
export class DeriveError extends Error {
  constructor(code, file, message) {
    super(`${code} ${file}: ${message}`);
    this.code = code;
  }
}

export const position = ([x, y]) => ({ x, y });

/** Verlangt, dass Raum und Grundriss dieselben Namen führen. */
export function sameKeys(file, what, inRoom, inPlan) {
  const missing = inRoom.filter((k) => !inPlan.includes(k));
  if (missing.length) throw new DeriveError("grundriss.missing", file, `${what} ohne Eintrag in grundriss.json: ${missing.join(", ")}`);
  const extra = inPlan.filter((k) => !inRoom.includes(k));
  if (extra.length) throw new DeriveError("grundriss.unknown", file, `${what} in grundriss.json, aber nicht im Raum: ${extra.join(", ")}`);
}
