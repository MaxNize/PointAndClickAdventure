// Figurenraum: Creative sieht eine Figur im Licht des Spiels, dreht sie und spielt ihre Bewegungen ab (FA-DEV-27).
// Nur im Entwicklungsserver unter /figuren.html, der Build enthält die Seite nicht. Anleitung: docs/figurenraum.md.
import built from "virtual:built-assets";
import { createRoot } from "react-dom/client";
import { loadGameContent } from "../app/content.ts";
import { mountDeviceLost } from "../ui/loss/standalone.tsx";
import { readAddress } from "./address.ts";
import { stock } from "./characters.ts";
import { recallDelivery } from "./lieferung.ts";
import { Page } from "./Page.tsx";
import "./figurenraum.css";

mountDeviceLost();
const root = createRoot(document.getElementById("root")!);
try {
  const content = loadGameContent(), { file } = readAddress(location.search), recalled = file ? await recallDelivery(file) : [];
  root.render(<Page content={content} stock={stock(content, built)} recalled={recalled} />);
} catch (e) {
  root.render(<div className="curtain"><strong>Der Figurenraum startet nicht</strong><p>{e instanceof Error ? e.message : String(e)}</p></div>);
  throw e;
}
