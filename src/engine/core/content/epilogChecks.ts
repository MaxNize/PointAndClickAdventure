// Prüfungen der Epiloge (FA-E-79, Asset-Vertrag: Epilog). Verweise und nie gesetzte Flags prüft references.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, EpilogEntry } from "./load.ts";

const errorsOf = ({ def: { pictures, steps }, file }: EpilogEntry): ContentError[] =>
  steps.flatMap(({ picture }, i) => (Object.hasOwn(pictures, picture) ? [] : [{ code: "epilog.picture-missing", file, message: `steps.${i}: Bild „${picture}“ steht nicht in „pictures“. Im Spiel liefe nur der Text` }]));

export const epilogErrors = (content: ContentIndex): ContentError[] => [...content.epilogs.values()].flatMap(errorsOf);
