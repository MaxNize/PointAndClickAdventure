// Eröffnung des gewählten Spiels (`@game`, world/gameExtras.ts). Ohne Titel (Bilder, Tests, fester Startraum) tritt niemand
// ein, dann entfällt sie wie bei einem Spiel ohne eigene. In diesem Fall schwingen nur die Türen des Titels auf.
import { readGameOptions } from "../../app/options.ts";
import type { CreateOpening, Opening } from "../../world/gameExtras.ts";

const NONE: Opening = { update() {}, dispose() {} };
const titled = () => typeof document !== "undefined" && readGameOptions(location.search).title;

export const startOpening = (create: CreateOpening | undefined, ...deps: Parameters<CreateOpening>): Opening => (create && titled() ? create(...deps) : NONE);
