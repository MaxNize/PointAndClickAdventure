// Messlatte und Größenangaben über dem Bild. Gezeichnet auf eine eigene Fläche, damit Striche und Zahlen scharf bleiben und
// „Bild speichern“ sie mitnehmen kann.
import { Vector3, type PerspectiveCamera } from "three";
import type { Body } from "./body.ts";

const HIGH = 2.2, STEP = 0.1, GOLD = "#e0ad4a", TEXT = "#f6ecd8";
const meters = (v: number) => `${v.toFixed(2).replace(".", ",")} m`;

export type Overlay = { draw(input: { camera: PerspectiveCamera; feet: Vector3; bodies: readonly Body[]; ruler: boolean }): void };

export function createOverlay(canvas: HTMLCanvasElement): Overlay {
  const g = canvas.getContext("2d")!, right = new Vector3(), point = new Vector3();
  const clear = () => {
    const [w, h] = [Math.round(canvas.clientWidth * devicePixelRatio), Math.round(canvas.clientHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.clearRect(0, 0, w, h);
  };
  const place = (camera: PerspectiveCamera, v: Vector3) => { point.copy(v).project(camera); return [((point.x + 1) / 2) * canvas.clientWidth, ((1 - point.y) / 2) * canvas.clientHeight] as const; };
  const write = (text: string, x: number, y: number, align: CanvasTextAlign, size = 13) => {
    g.font = `${size}px Georgia, serif`; g.textAlign = align; g.textBaseline = "middle";
    g.lineWidth = 3; g.strokeStyle = "rgb(12 7 8 / 0.75)"; g.strokeText(text, x, y); g.fillStyle = TEXT; g.fillText(text, x, y);
  };
  const line = (from: readonly [number, number], to: readonly [number, number], width: number) => { g.lineWidth = width; g.strokeStyle = GOLD; g.beginPath(); g.moveTo(...from); g.lineTo(...to); g.stroke(); };
  /** Ort neben den Füßen, `side` Meter nach rechts im Bild */
  const beside = (feet: Vector3, side: number, up: number) => feet.clone().addScaledVector(right, side).setY(feet.y + up);
  function rule(camera: PerspectiveCamera, feet: Vector3) {
    line(place(camera, beside(feet, -0.62, 0)), place(camera, beside(feet, -0.62, HIGH)), 1.5);
    for (let i = 0; i <= Math.round(HIGH / STEP); i++) {
      const big = i % 5 === 0, at = beside(feet, -0.62, i * STEP), from = place(camera, at);
      line(from, place(camera, beside(feet, big ? -0.72 : -0.67, i * STEP)), big ? 2 : 1);
      if (big) write(meters(i * STEP), from[0] - 34, from[1], "right");
    }
  }
  function crown(camera: PerspectiveCamera, { root, entry }: Body) {
    const top = place(camera, root.position.clone().setY(root.position.y + entry.spec.height)), feet = root.position, y = entry.spec.height;
    line(place(camera, beside(feet, -0.2, y)), place(camera, beside(feet, 0.2, y)), 1.5);
    write(entry.name, top[0], top[1] - 30, "center", 14);
    write(meters(entry.spec.height), top[0], top[1] - 13, "center");
  }
  let empty = true;
  return {
    draw({ camera, feet, bodies, ruler }) {
      if (!ruler && empty) return;
      clear();
      empty = !ruler;
      if (!ruler) return;
      right.set(1, 0, 0).transformDirection(camera.matrixWorld).setY(0).normalize();
      rule(camera, feet);
      for (const body of bodies) crown(camera, body);
    },
  };
}
