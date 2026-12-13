// Werkzeuge des Testraums (FA-DEV-17, Architektur: Testraum), automatisch gefunden: jedes
// `werkzeuge/<gruppe>/<werkzeug>/index.ts` mit einem `TestraumTool` als Default-Export. Ein neues Werkzeug braucht
// deshalb keine Änderung an einer gemeinsamen Datei. Gruppen wegen höchstens 5 Ordnern je Ordner (EP-25):
// `figuren/` (figur, einsetzen, animation, werte) und `ansicht/` (zeit, hilfslinien, galerie, buehnenwahl).
import { collectTools, type ToolModule } from "./shell/tool.ts";

export const TOOLS = collectTools(import.meta.glob<ToolModule>("./werkzeuge/*/*/index.ts", { eager: true }));
