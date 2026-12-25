// Eigene Bausteine eines Spiels für seine Szenen (`own` in szenen.json, FA-E-41). Hier steht nur, wie sie heißen und welche Zahlen sie
// nehmen. Jedes Spiel meldet seine in `blocks.ts` an (tools/lib/games.mjs), reine Daten, damit auch die Prüfung in Node sie liest.

export type BlockCurve = {
  min: number; max: number;
  /** Wert außerhalb einer Szene, dann ist der Baustein unsichtbar */ rest: number;
};
export type BlockSpec = {
  /** Raum, in dem der Baustein steht */ room: string;
  /** Jeder Baustein hat eine Story, ihre ID steht im Anforderungskatalog. */ story: string;
  curves: Readonly<Record<string, BlockCurve>>;
};
/** Name des Bausteins → Angaben */
export type BlockSpecs = Readonly<Record<string, BlockSpec>>;
