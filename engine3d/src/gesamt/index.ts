// Eigener Code des durchgehenden Spiels (docs/vertrag/kapitelwechsel.md): alles, was Prolog und Kapitel 1 bis 3 mitbringen. Bekommt ein
// Kapitel eine Szene oder einen Baustein dazu, hat ihn auch `gesamt`. Der Titel lädt mit Bildern und Karte des Kapitels aus dem Stand.
import prologue from "../hauptspiel/index.ts";
import { titleFor } from "../hauptspiel/title/Title.tsx";
import chapter1 from "../kapitel1/index.ts";
import chapter2 from "../kapitel2/index.ts";
import chapter3 from "../kapitel3/index.ts";
import type { GameExtras } from "../world/gameExtras.ts";
import { OCCASIONS } from "./loading.ts";

const parts = [prologue, chapter1, chapter2, chapter3], blocks = parts.flatMap((part) => part.blocks ?? []);

const extras: GameExtras = {
  ...prologue,
  Title: titleFor(...OCCASIONS),
  scenes: [...new Set(parts.flatMap((part) => part.scenes ?? []))],
  blocks: { specs: Object.assign({}, ...blocks.map((b) => b.specs)), create: Object.assign({}, ...blocks.map((b) => b.create)) },
};
export default extras;
