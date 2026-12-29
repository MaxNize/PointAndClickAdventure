// Füllt die Tasche im laufenden Spiel: lädt alle Modelle und bereitet jedes vor, sobald es da ist. Keins wartet auf ein anderes.
import type { Bag } from "./bag.ts";
import { nextJob } from "./order.ts";

/** `turn`: wartet auf ein eigenes Bild, in dem es stocken darf, `rest` nur, wenn es gerade nicht darf. Ergibt die Stellplätze, die leer bleiben, mit ihrem Fehler. */
export async function fillBag(bag: Bag, turn: () => Promise<void>, rest: () => Promise<void>): Promise<Map<number, unknown>> {
  const loaded = new Set<number>(), failed = new Map<number, unknown>(), loads = new Set<Promise<void>>();
  await turn();
  bag.items.forEach((_, slot) => {
    const load: Promise<void> = bag.load(slot).then(() => { loaded.add(slot); }, (e: unknown) => { failed.set(slot, e); }).finally(() => loads.delete(load));
    loads.add(load);
  });
  await turn();
  bag.showcase.light();
  for (let job; (job = nextJob(loaded, bag.carried(), bag.done)) || loads.size;) {
    if (!job) { await Promise.race(loads); continue; }
    await turn();
    try { await bag.prepare(job, turn, rest); } catch (e) { failed.set(job.slot, e); loaded.delete(job.slot); }
  }
  return failed;
}
