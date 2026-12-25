import { importedFigure } from "../kit/import/figure.ts";
import { withMop } from "./mopp.ts";

export default await importedFigure("domus-lignum-hausmeister", { extend: withMop });
