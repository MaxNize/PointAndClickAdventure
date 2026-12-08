// Werkzeug „Asset-Galerie“ (FA-DEV-23): jeder Gegenstand (icon.svg und world.svg), jeder Raum und jede Figur je Ansicht
// als Kachel, in einem eigenen Hauptreiter statt der Bühne. Das Feld in der Seitenleiste trägt Filter und Einstellungen.
// Dazu je Prop eine Kachel mit Kategorie und Tags (FA-DEV-25), die Quelle steht in logik/tiles.ts.
import type { TestraumTool } from "../../../shell/tool.ts";
import { GalerieMain } from "./GalerieMain.tsx";
import { GaleriePanel } from "./GaleriePanel.tsx";
import { GALLERY_ID } from "./logik/filter.ts";
import "./ansicht/galerie.css";

const galerie: TestraumTool = { id: GALLERY_ID, title: "Asset-Galerie", order: 70, Panel: GaleriePanel, Main: GalerieMain };

export default galerie;
