// Typen der Schrittrunde (FA-E-71, FA-E-72): was die Regeln aus einer Runde lesen und welchen Stand sie rechnen. Effekte, Raum und
// Koordinaten der Punkte braucht keine Regel, sie stehen deshalb nicht hier. Der Stand ist vollständig: Mehr muss niemand merken.

/** Eine Aufgabe am Weg, z. B. eine Lampe, die wieder brennen soll. `steps` ist die Arbeit daran, ohne den Weg dorthin. */
export type Task = { readonly steps: number };
/** Aufgaben nach Kennung. Ihre Reihenfolge entscheidet, wenn mehrere offen sind. */
export type Tasks<T extends Task = Task> = Readonly<Record<string, T>>;
/** Eine Aufgabe, die in diesem Schritt fertig wurde */
export type Done = { readonly task: string };

/** Was an den Aufgaben offen ist. Beides nur für bekannte Aufgaben, `open` in deren Reihenfolge. */
export type WorkStand = {
  readonly open: readonly string[];
  /** Schon getane Schritte je offener Aufgabe, ohne Eintrag 0 */
  readonly work: Readonly<Record<string, number>>;
};

/** Rundgang: Eine Figur geht `path` ab, der letzte Punkt ist das Ziel. */
export type WalkRules = {
  readonly path: readonly { readonly id: string }[];
  readonly tasks: Tasks<Task & { readonly at: string }>;
  /** Pünktlich ist eine Ankunft bis einschließlich Schritt `after` */
  readonly bell: { readonly after: number };
};
export type Arrival = "onTime" | "late";
export type WalkStand = WorkStand & {
  /** Punkt aus `path`, an dem die Figur steht. Ohne Angabe steht sie am Ausgangsplatz. */
  readonly at?: string;
  /** Getane Schritte, gezählt nur bis `bell.after` */
  readonly steps: number;
  /** Erledigte Aufgaben, sie gehen nicht wieder auf */
  readonly done: readonly string[];
  /** Die Glocke hat geschlagen */
  readonly bell: boolean;
  /** Die Figur ist am Ziel, danach geschieht nichts mehr */
  readonly arrived?: Arrival;
};
export type WalkStep = {
  readonly stand: WalkStand;
  /** Punkt, zu dem die Figur in diesem Schritt geht */
  readonly move?: string;
  readonly done: readonly Done[];
  /** Die Glocke schlägt am Ende dieses Schritts */
  readonly bell: boolean;
  /** Die Figur kommt in diesem Schritt an */
  readonly arrived?: Arrival;
};

/** Kreis, in dem ein Wächter die Spielfigur entdeckt. Der Rand gehört dazu. */
export type Zone = { readonly x: number; readonly y: number; readonly radius: number };
/** Wächter: Jede Figur hat einen Posten und geht nur für eine Aufgabe weg. */
export type PostRules = {
  readonly figures: readonly { readonly figure: string; readonly zone: Zone }[];
  readonly tasks: Tasks;
};
export type PostStand = WorkStand & {
  /** Aufgabe, an der eine Figur steht. Ohne Eintrag steht sie am Posten. */
  readonly at: Readonly<Record<string, string>>;
  /** Die Spielfigur ist entdeckt, bis zum Zurücksetzen entdeckt sie niemand noch einmal */
  readonly seen: boolean;
};
/** Wohin eine Figur geht, ohne `to` nach Hause an ihren Posten */
export type PostMove = { readonly figure: string; readonly to?: string };
export type PostStep = { readonly stand: PostStand; readonly moves: readonly PostMove[]; readonly done: readonly Done[] };

/** Länge des Wegs vom Posten einer Figur zu einer Aufgabe, `Infinity` ohne Weg */
export type PostDistance = (figure: string, task: string) => number;
