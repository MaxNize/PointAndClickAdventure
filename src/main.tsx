import { createElement, lazy, StrictMode, Suspense, type ComponentType, type LazyExoticComponent } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./engine/render/Game.tsx";
import { onCaughtError, RoomBoundary } from "./engine/render/RoomBoundary.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("render.root_missing: Element #root fehlt in index.html");

// Entwicklungsseiten unter `/?dev=<name>`: Figuren-Vorschau (FA-DEV-15), Testraum (FA-DEV-17). Vite ersetzt
// import.meta.env.DEV im Produktions-Build durch false und lässt die Tabelle samt dynamischer Importe und Seiten weg
// (FA-DEV-06). Deshalb steht jeder Import lexikalisch unter dieser Bedingung.
const DEV_PAGES: ReadonlyMap<string, LazyExoticComponent<ComponentType>> = import.meta.env.DEV
  ? new Map([
      ["figuren", lazy(() => import("./engine/dev/figuren-vorschau/FigurenVorschau.tsx"))],
      ["testraum", lazy(() => import("./engine/dev/testraum/index.ts"))],
    ])
  : new Map();
// Klein geschrieben und per createElement gezeigt: Eine großgeschriebene Variable auf oberster Ebene meldet React Refresh
// als Komponente an. Dann wird main.tsx zur Fast-Refresh-Grenze und importiert sich selbst mit Zeitstempel. Ändert sich
// Inhalt, während die Seite lädt, liefe main.tsx so zweimal und riefe createRoot zweimal auf (doppelte Seite).
const devPage = DEV_PAGES.get(new URLSearchParams(location.search).get("dev") ?? "");

// RoomBoundary fängt Ausnahmen beim Aufbau des Raums und zeigt den Fehlerraum (NF-V-04).
createRoot(root, { onCaughtError }).render(
  <StrictMode>
    {devPage ? (
      <Suspense fallback={null}>{createElement(devPage)}</Suspense>
    ) : (
      <RoomBoundary>
        <Game />
      </RoomBoundary>
    )}
  </StrictMode>,
);
