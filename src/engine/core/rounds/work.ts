// Der gemeinsame Takt beider Schrittrunden (FA-E-71, FA-E-72): Ist die Aufgabe offen, ist ein Schritt ein Schritt Arbeit daran.
// Reine Funktionen ohne Laufzeit: Ein Stand geht hinein, ein neuer kommt heraus.
import type { Done, Tasks, WorkStand } from "./types.ts";

/** Nur eigene Einträge: Eine Kennung wie `constructor` ist erlaubt und träfe sonst das Objekt selbst. */
export const own = <T>(record: Readonly<Record<string, T>>, key: string): T | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined;

const without = <T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

/** Öffnet eine Aufgabe. Eine offene behält ihre getane Arbeit, eine unbekannte ändert nichts. */
export const opened = (tasks: Tasks, { open, work }: WorkStand, task: string): WorkStand =>
  ({ open: Object.keys(tasks).filter((name) => name === task || open.includes(name)), work });

/** Ein Schritt Arbeit an einer offenen Aufgabe. Nach dem letzten ist sie zu und beginnt beim nächsten Öffnen von vorn. */
export function worked(tasks: Tasks, { open, work }: WorkStand, task: string): WorkStand & { readonly done: Done[] } {
  const count = (own(work, task) ?? 0) + 1;
  if (count < (own(tasks, task)?.steps ?? 0)) return { open, work: { ...work, [task]: count }, done: [] };
  return { open: open.filter((name) => name !== task), work: without(work, task), done: [{ task }] };
}
