// Was die Regeln für eine Figur finden (figureRules.ts, figureClips.ts).

/** Eintrag in anpassung.json, den diese Fassung nicht braucht. `entry` ist in beiden Fassungen gleich */
export type Unused = { entry: string; text: string };
export type Report = { errors: string[]; warnings: string[]; info: string };
export type Findings = Report & { unused: Unused[] };
export const report = (part: Partial<Findings> = {}): Findings => ({ errors: [], warnings: [], info: "", unused: [], ...part });
