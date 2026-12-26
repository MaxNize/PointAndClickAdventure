// Die Meldung für die Seiten ohne die Oberfläche des Spiels: Figurenraum, Betrachter, Probeszene. Das Spiel hängt `DeviceLost` selbst ein (main.tsx).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { deviceLoss } from "../../render/deviceLoss.ts";
import "../styles/tokens.css";
import "../styles/button.css";
import { DeviceLost } from "./DeviceLost.tsx";

export function mountDeviceLost(): void {
  const notice = document.createElement("div");
  document.body.append(notice);
  createRoot(notice).render(<StrictMode><DeviceLost loss={deviceLoss} after="" /></StrictMode>);
}
