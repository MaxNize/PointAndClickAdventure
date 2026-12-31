// Was sich seit dem letzten Mal geändert hat, ohne Renderer. Grundlage für calmMeshes.ts: Erst wenn alles gleich ist, darf ein
// Netz seine Werte behalten.

type Parts = { elements?: ArrayLike<number>; isColor?: boolean; r?: number; g?: number; b?: number; isTexture?: boolean; id?: number; version?: number; x?: number; y?: number; z?: number; w?: number };

const ids = new WeakMap<object, number>();
let lastId = 0;
/** Eine Nummer je Objekt. Wer nur sie merkt, hält das Objekt nicht im Speicher: Ein Programm lebt länger als der Raum, dessen Texturen es las. */
export function idOf(o: object | null | undefined): number {
  if (!o) return 0;
  let id = ids.get(o);
  if (id === undefined) ids.set(o, (id = ++lastId));
  return id;
}

/** Merkt sich eine Reihe von Werten und sagt, ob die nächste Reihe anders ist. Vektoren, Farben und Matrizen zählen mit ihrem Inhalt, Texturen mit Nummer und Fassung. */
export class Noted {
  private readonly seen: unknown[] = [];
  private at = 0;
  private other = false;

  start(): this { this.at = 0; this.other = false; return this; }

  put(value: unknown): void {
    if (this.at >= this.seen.length || !Object.is(this.seen[this.at], value)) { this.seen[this.at] = value; this.other = true; }
    this.at++;
  }

  list(values: ArrayLike<unknown>): void {
    this.put(values.length);
    for (let i = 0; i < values.length; i++) this.put(values[i]);
  }

  /** Ist bis hierher schon etwas anders? */
  get differs(): boolean { return this.other; }

  /** Ein Wert, wie ihn ein Uniform trägt */
  value(value: unknown): void {
    if (typeof value !== "object" || value === null) { this.put(value); return; }
    const v = value as Parts;
    if (v.elements) this.list(v.elements);
    else if (v.isColor) { this.put(v.r); this.put(v.g); this.put(v.b); }
    else if (v.isTexture) { this.put(v.id); this.put(v.version); }
    else if (typeof v.x === "number") { this.put(v.x); this.put(v.y); this.put(v.z); this.put(v.w); }
    // Ein Satz aus mehreren Werten, etwa die Messpunkte eines Netzes: Sie ändern sich im selben Objekt.
    else if (Object.getPrototypeOf(v) === Object.prototype) { for (const k in v) this.value(v[k as keyof Parts]); }
    else this.put(v);
  }

  /** Schließt die Reihe ab: War etwas anders als beim letzten Mal? */
  end(): boolean {
    if (this.seen.length !== this.at) { this.seen.length = this.at; this.other = true; }
    return this.other;
  }
}

/**
 * Wann darf ein Netz ruhen? Im Bild einer Änderung steht im Bewegungsvektor noch die vorige Lage. Erst ein weiteres volles Bild
 * schreibt dort die jetzige hinein, sonst zöge das Netz nach dem Anhalten für immer Schlieren. Zwei Durchgänge im selben Bild
 * zählen als eines, denn three rückt die Lage nur einmal je Bild weiter.
 */
export class CalmState {
  readonly noted = new Noted();
  private frame = -1;
  private settled = false;

  /** Vergisst alles, der nächste Vergleich gilt als Änderung. */
  forget(): void { this.noted.start().end(); this.settled = false; }

  /** Nach dem Vergleich aufrufen. `true`: Das Netz darf seine Werte behalten. */
  rest(changed: boolean, frame: number): boolean {
    if (changed) { this.frame = frame; this.settled = false; return false; }
    if (this.settled) return true;
    this.settled = frame !== this.frame;
    return false;
  }
}
