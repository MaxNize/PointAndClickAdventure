// Macht aus Umrissen und Flanken Pfade und fertige SVG-Dateien. SVG zählt y nach unten, die Schrift nach oben.
import { facets } from "./facets.mjs";
import { extent, set } from "./set.mjs";

const num = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, "$1.");
/** Pfad aus Kurven, `place` rückt Punkte an ihren Ort */
export function curves(shapes, place, fine = num) {
  const at = (p) => place(p).map(fine).join(" ");
  return shapes.map((s) => `M${at(s.from)}${s.to.map((q) => (q.length === 1 ? "L" : "C") + q.map(at).join(" ")).join("")}Z`).join("");
}
export const flank = (points, place) => `M${points.map((p) => place(p).map(num).join(" ")).join("L")}Z`;

/** Ein Wort fertig zum Zeichnen. `faces`: Schliff, höchste Drehung je Flanke. `margin`: Rand rundum. `base`: Höhe der Grundlinie im Bild. */
export function drawn(style, text, { faces = 0, margin = 0, fine = num } = {}) {
  const word = set(style, text), e = extent(word), base = style.H + margin + (e.high > style.H + 40 ? e.high - style.H : 0), place = ([x, y]) => [x - e.left + margin, base - y];
  const letters = word.map((l) => ({ name: l.name, from: Math.round(place([Math.min(...l.shapes.map((s) => extent([{ shapes: [s] }]).left)), 0])[0]), to: Math.round(place([Math.max(...l.shapes.map((s) => extent([{ shapes: [s] }]).right)), 0])[0]), d: curves(l.shapes, place, fine),
    ...(faces && { faces: facets(l.shapes, faces).map((f) => [Math.round((f.turn * 180) / Math.PI + 360) % 360, flank(f.points, place)]) }) }));
  return { text, width: Math.ceil(e.right - e.left + 2 * margin), height: Math.ceil(base + margin + style.over), base, letters };
}

/** Helligkeit einer Flanke, 0 bis 1. Die Schrift ist vertieft: Licht aus `from` (Grad, 90 oben) trifft die Flanke gegenüber. */
export const shine = (turn, from) => Math.min(1, Math.max(0, 0.6 + Math.cos(((turn - from) * Math.PI) / 180) * 0.52));
const TONES = ["#4a2a22", "#7a4828", "#a66d31", "#c78a40", "#dfae62", "#f0cf8f", "#fde9c2"];
/** Zwischentöne, damit die Rundungen fließen statt zu stufen */
const FLOW = 24, parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function toneAt(k) {
  const at = k * (TONES.length - 1), i = Math.min(TONES.length - 2, Math.floor(at)), [a, b] = [parts(TONES[i]), parts(TONES[i + 1])];
  return `#${a.map((v, c) => Math.round(v + (b[c] - v) * (at - i)).toString(16).padStart(2, "0")).join("")}`;
}
/** Geschliffenes Gold: jede Flanke bekommt ihren Ton nach dem Licht von unten links */
export function gilded(d, letters, light = 240) {
  const rows = new Map();
  for (const l of letters) for (const [turn, path] of l.faces) { const step = Math.round(shine(turn, light) * FLOW); rows.set(step, (rows.get(step) ?? "") + path); }
  return `<path fill="#a8662c" d="${d}"/>${[...rows].sort(([a], [b]) => a - b).map(([step, p]) => `<path fill="${toneAt(step / FLOW)}" d="${p}"/>`).join("")}`;
}
export const file = (w, h, body, title = "Memento Auri") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">${body}</svg>\n`;
