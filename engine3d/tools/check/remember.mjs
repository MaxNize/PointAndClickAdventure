// Merkt sich grüne Ergebnisse einer langen Prüfung im gemeinsamen Vorrat (tools/lib/store.mjs), in der CI nie. Der Fingerabdruck
// umfasst den ganzen Code der Prüfung samt Importen und alle Dateien, die sie liest.
import fs from "node:fs";
import { nameOf } from "../lib/sources.mjs";
import { strangers, watchReads } from "../lib/watchReads.mjs";

/** Wer während eines langen Laufs am Code der Prüfung schreibt, hat noch den alten im Speicher, aber schon den neuen auf der Platte. */
const loadedAsIs = (files) => files.every((file) => (fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0) < performance.timeOrigin);

/**
 * Führt `run` aus oder gibt das gemerkte Ergebnis mit `unchanged: true` zurück. `code`: Dateien der Prüfung, `data`: was sie liest,
 * auch wenn es fehlt (aus `sources`, damit Fingerabdruck und Ergebnis vom selben Inhalt stammen). Warnungen werden mitgemerkt, Ergebnisse mit Fehlern nie. Liest die Prüfung etwas anderes, ist das ein Fehler.
 * @param {{ kind: string; id: string; code: string[]; data: string[]; sources: ReturnType<typeof import("../lib/sources.mjs").openSources>; store?: ReturnType<typeof import("../lib/store.mjs").createStore> }} what
 */
export async function remembered({ kind, id, code, data, sources, store }, run) {
  const program = sources.collect(code), found = sources.collect(code, data), memory = loadedAsIs([...program.files.keys()]) ? store : undefined, key = `${id}-${sources.fingerprint(found, `v8 ${process.versions.v8}`)}`, known = memory?.take(kind, key)?.note;
  if (known) return { ...known, unchanged: true };
  const watch = watchReads();
  let result, seen;
  try { result = await run(); } finally { seen = watch.stop(); }
  const unknown = strangers(seen, found.files).map(nameOf);
  if (unknown.length) return { ...result, errors: [...result.errors, `Die Prüfung liest ${unknown.join(", ")}. Ihr Fingerabdruck kennt das nicht, eine Änderung daran bliebe unbemerkt. In die Liste ihrer Dateien aufnehmen`] };
  if (!result.errors.length) memory?.keep(kind, key, result);
  return result;
}
