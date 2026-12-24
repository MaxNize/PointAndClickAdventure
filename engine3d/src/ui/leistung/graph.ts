// Zeichnet die Bildzeiten der letzten Bilder auf ein kleines Canvas. Ohne React, einige Male je Sekunde.
import { KEPT_FRAMES, type FrameLog } from "../../render/frameMeter.ts";

const SHOWN = 240, TOP_MS = 50;
/** 60 und 30 Bilder je Sekunde */
const MARKS = [[1000 / 60, "16,7"], [1000 / 30, "33,3"]] as const;
/** Dieselben Farben stehen in leistung.css an den Zahlen. */
const COLORS = { interval: "#f6ecd8", cpu: "#f0a03c", gpu: "#62c4d6" } as const;

export function drawGraph(canvas: HTMLCanvasElement, log: FrameLog): void {
  const ratio = devicePixelRatio, width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const g = canvas.getContext("2d");
  if (!g || !width) return;
  const font = Math.max(13, height / ratio / 7) * ratio, left = font * 2.5, y = (ms: number) => height - (Math.min(ms, TOP_MS) / TOP_MS) * height;
  g.clearRect(0, 0, width, height);
  g.font = `${font}px Georgia, serif`;
  g.lineWidth = ratio;
  for (const [ms, name] of MARKS) {
    const at = Math.round(y(ms)) + 0.5;
    g.strokeStyle = "#f6ecd84d";
    g.beginPath(); g.moveTo(left, at); g.lineTo(width, at); g.stroke();
    g.fillStyle = "#f6ecd8b3";
    g.fillText(name, 0, at + font * 0.35);
  }
  const from = log.frames - SHOWN, first = Math.max(0, from);
  g.lineWidth = 1.5 * ratio;
  g.lineJoin = "round";
  for (const key of ["interval", "gpu", "cpu"] as const) {
    const values = log[key];
    let begun = false;
    g.strokeStyle = COLORS[key];
    g.beginPath();
    for (let i = first; i < log.frames; i++) {
      const ms = values[i % KEPT_FRAMES]!, x = ((i - from) / (SHOWN - 1)) * (width - left) + left;
      // Nicht jedes Bild hat eine GPU-Zeit, die Linie verbindet die gemessenen.
      if (ms !== ms) continue;
      if (begun) g.lineTo(x, y(ms)); else { g.moveTo(x, y(ms)); begun = true; }
    }
    g.stroke();
  }
}
