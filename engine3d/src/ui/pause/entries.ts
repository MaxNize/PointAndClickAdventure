// Punkte des Pausenmenüs je Ansicht und wohin sie führen. Reihenfolge ist Leserichtung.

/** `ersetzen`: Soll ein belegter Platz überschrieben werden? `verlassen`: zum Hauptmenü, obwohl nicht alles gesichert ist */
export type View = "pause" | "speichern" | "laden" | "ersetzen" | "verlassen";
/** Eine Ansicht öffnen oder etwas tun. `zurueck` geht dahin, wohin auch Esc führt. */
export type Act = View | "weiter" | "hauptmenue" | "ueberschreiben" | "gehen" | "zurueck";
export type Entry = { act: Act; label: string; /** Warum es gerade nicht geht. Der Punkt ist dann grau. */ why?: string | undefined };
/** `saves`: Dieses Spiel liest und schreibt Stände. `blocked`: warum Speichern gerade nicht geht */
export type Offer = { saves: boolean; blocked?: string | undefined };

const BACK: Entry = { act: "zurueck", label: "Zurück" }, CANCEL: Entry = { act: "zurueck", label: "Abbrechen" };
const SURE = { ersetzen: [CANCEL, { act: "ueberschreiben", label: "Überschreiben" }], verlassen: [CANCEL, { act: "gehen", label: "Zum Hauptmenü" }] } as const satisfies Partial<Record<View, readonly Entry[]>>;

export function entriesOf(view: View, { saves, blocked }: Offer): readonly Entry[] {
  if (view === "speichern" || view === "laden") return [BACK];
  if (view !== "pause") return SURE[view];
  const on: Entry = { act: "weiter", label: "Weiterspielen" };
  // Mit eigenem Anfang in der Adresse gibt es keine Stände und keinen Titel, zu dem es zurückginge.
  return saves ? [on, { act: "speichern", label: "Speichern", why: blocked }, { act: "laden", label: "Laden" }, { act: "hauptmenue", label: "Zum Hauptmenü" }] : [on];
}

/** Wohin Esc führt, `undefined` schließt. `playing`: Aus dem Titel gibt es nur die Liste zum Laden, dahinter liegt keine Pause. */
export function backOf(view: View, playing: boolean): View | undefined {
  if (view === "ersetzen") return "speichern";
  return view === "pause" || !playing ? undefined : "pause";
}
