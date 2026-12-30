// Nur für Tests: zwei winzige Spiele als dritte und vierte Ebene, über Kapitel 1 über dem Prolog (layerStack.ts). Jedes hat einen eigenen
// Flur und stellt etwas ins Zimmer, neben die Beigaben von Kapitel 1. Sie stehen nicht in tools/lib/games.mjs, kein Prüfschritt und kein
// Build kennt sie.
import { GAMES } from "../../tools/lib/games.mjs";

const at = (name: string) => ({ content: `e2e/fixtures/${name}/content`, world: `e2e/fixtures/${name}/world3d` });
export const PRUEFSPIEL = { ...at("pruefspiel"), over: "kapitel1" };
/** Die vierte Ebene. Vor dem Laden kommt das Prüfspiel darunter mit `addPruefspiele` in die Liste der Spiele. */
export const PRUEFSPIEL_OBEN = { ...at("pruefspiel-oben"), over: "pruefspiel" };
export const PRUEFSPIELE = { pruefspiel: { ...PRUEFSPIEL, title: "Prüfspiel" }, "pruefspiel-oben": { ...PRUEFSPIEL_OBEN, title: "Prüfspiel oben" } };
/** Gilt nur für den laufenden Prozess, also für eine Testdatei */
export const addPruefspiele = (): void => void Object.assign(GAMES, PRUEFSPIELE);
