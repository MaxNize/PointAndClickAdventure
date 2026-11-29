import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./engine/render/Game.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("render.root_missing: Element #root fehlt in index.html");

// Figuren-Vorschau unter `/?dev=figuren` (FA-DEV-15). Vite ersetzt import.meta.env.DEV im Produktions-Build durch
// false und lässt den dynamischen Import samt Vorschau weg (FA-DEV-06).
const Preview =
  import.meta.env.DEV && new URLSearchParams(location.search).get("dev") === "figuren"
    ? lazy(() => import("./engine/dev/figuren-vorschau/FigurenVorschau.tsx"))
    : undefined;

createRoot(root).render(
  <StrictMode>
    {Preview ? (
      <Suspense fallback={null}>
        <Preview />
      </Suspense>
    ) : (
      <Game />
    )}
  </StrictMode>,
);
