// Überspringt wie ein Spieler, durch Gedrückthalten (src/input/bindHold.ts). Hält, bis der Ring voll und wieder weg ist.
// Endet die Sequenz inzwischen von selbst, erscheint kein Ring mehr: Dann gibt es auch nichts zu überspringen.
/** `by`: Taste oder `mouse` */
export async function holdToSkip(page, by = "mouse") {
  const ring = page.locator("[data-testid=hold]"), part = by === "mouse" ? page.mouse : page.keyboard, args = by === "mouse" ? [] : [by];
  await ring.waitFor({ state: "detached", timeout: 10_000 }); // ein Hinweis von vorhin
  await part.down(...args);
  try {
    await ring.waitFor({ state: "attached", timeout: 2000 }).then(() => ring.waitFor({ state: "detached", timeout: 30_000 }), () => {});
  } finally { await part.up(...args); }
}
