// In welcher Reihenfolge die Gegenstände vorbereitet werden. Zu sehen ist zuerst nur, was in der Tasche liegt.

/** `row`: das Bildchen im Fach, `large`: groß zum Ansehen */
export type Job = { slot: number; where: "row" | "large" };
export type Done = { [where in Job["where"]]: ReadonlySet<number> };

/** Was als Nächstes dran ist: erst die Tasche, Bildchen vor Nahansicht, dann alles, was noch hineinkommen kann. Vor jedem Stück neu gefragt, deshalb kommt ein neuer Gegenstand gleich danach. */
export function nextJob(count: number, carried: Iterable<number>, done: Done): Job | undefined {
  const all = Array.from({ length: count }, (_, slot) => slot);
  for (const slots of [[...carried], all]) for (const where of ["row", "large"] as const) {
    const slot = slots.find((s) => !done[where].has(s));
    if (slot !== undefined) return { slot, where };
  }
  return undefined;
}
