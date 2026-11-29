import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./engine/render/Game.tsx";
import { onCaughtError, RoomBoundary } from "./engine/render/RoomBoundary.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("render.root_missing: Element #root fehlt in index.html");

// RoomBoundary fängt Ausnahmen beim Aufbau des Raums und zeigt den Fehlerraum (NF-V-04).
createRoot(root, { onCaughtError }).render(
  <StrictMode>
    <RoomBoundary>
      <Game />
    </RoomBoundary>
  </StrictMode>,
);
