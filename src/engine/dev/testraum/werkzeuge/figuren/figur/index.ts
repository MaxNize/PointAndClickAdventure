// Werkzeug „Figur“ (FA-DEV-17): Spielfigur wählen und wechseln. Vorlage für jedes weitere Werkzeug: ein Ordner unter
// werkzeuge/<gruppe>/, `index.ts` mit einem `TestraumTool` als Default-Export. `order`: figur 10, einsetzen 20,
// animation 30, werte 40, zeit 50, hilfslinien 60, galerie 70, buehnenwahl 80.
import type { TestraumTool } from "../../../shell/tool.ts";
import { FigurPanel } from "./FigurPanel.tsx";

const figur: TestraumTool = { id: "figur", title: "Figur", order: 10, Panel: FigurPanel };

export default figur;
