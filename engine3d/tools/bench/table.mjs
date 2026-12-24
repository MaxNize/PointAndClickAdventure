// Messreihen als Markdown-Tabelle. Zeilen sind Fälle, Spalten Bildabstand, fps und die Pässe.
// Zelle: Median über die Wiederholungen, in Klammern kleinster und größter Lauf. Der Median hält einen gestörten Lauf aus.
const num = (v) => v.toFixed(v < 10 ? 2 : 1).replace(".", ",");
const middle = (list) => { const s = [...list].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Median der Läufe mit Spanne. Für Pässe zählt das arithmetische Mittel je Lauf, weil ein Schatten mit 30 Hz jedes zweite Bild 0 ms kostet. */
export function cell(values) {
  const good = values.filter((v) => Number.isFinite(v));
  if (!good.length) return "–";
  return good.length > 1 ? `${num(middle(good))} (${num(Math.min(...good))}–${num(Math.max(...good))})` : num(good[0]);
}

export function table(results) {
  const names = [...new Set(results.flatMap((r) => r.runs.flatMap((m) => Object.keys(m.passes))))];
  const head = ["Fall", "Bildabstand ms", "p5–p95 im Lauf", "fps", "CPU ms", "GPU Summe ms", ...names, "Aufrufe", "Dreiecke"];
  const rows = results.map(({ name, runs }) => {
    if (!runs.length) return [name, "fehlgeschlagen", ...Array(head.length - 2).fill("–")];
    const interval = runs.map((r) => r.interval.median);
    return [name, cell(interval), `${num(mean(runs.map((r) => r.interval.p5)))}–${num(mean(runs.map((r) => r.interval.p95)))}`, (1000 / middle(interval)).toFixed(0),
      cell(runs.map((r) => r.cpu.median)), cell(runs.map((r) => r.gpu?.mean ?? NaN)), ...names.map((n) => cell(runs.map((r) => r.passes[n]?.mean ?? NaN))),
      runs[0].drawCalls, runs[0].triangles];
  });
  return [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
}
