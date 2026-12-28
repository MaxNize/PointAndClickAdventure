// Tasten, solange die Tafel „Ton“ offen ist. Alles andere geht weiter an das Spiel, auch M: Die hört nur `features/sound`, sonst schaltete sie doppelt.
/** `close`: Tafel zu. `keep`: gehört ihren Reglern. `pass`: geht sie nichts an */
export type PanelKey = "close" | "keep" | "pass";
export const panelKey = (key: string, inside: boolean): PanelKey => (key === "Escape" ? "close" : inside && /^(Arrow|Home|End| )/.test(key) ? "keep" : "pass");
