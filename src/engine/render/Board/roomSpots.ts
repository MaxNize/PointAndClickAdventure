// Klickziele der 2D-Fassung (FA-E-68): Mitte des Elements im Raum-SVG. Die Kamera steht, nur das Fenster ändert sich.
import type { Spots } from "./spots.ts";

export const roomSpots: Spots = {
  at(hotspot) {
    const box = document.querySelector(`svg[data-room] [id="${CSS.escape(hotspot)}"]`)?.getBoundingClientRect();
    return box && { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  },
  follow(listener) {
    window.addEventListener("resize", listener);
    return () => window.removeEventListener("resize", listener);
  },
};
