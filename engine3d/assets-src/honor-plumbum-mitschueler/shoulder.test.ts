// Hebt Honor den Arm, bleibt der Hemdärmel am Ansatz so dick wie in der Mitte des Oberarms, und er steckt weiter im Armloch der Weste.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { withSmile } from "../kit/figur/smile.ts";
import { bend } from "../kit/import/bend.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { poser } from "../kit/import/pose.ts";
import type { Source } from "../kit/import/read.ts";
import { withBooks } from "./carry.ts";
import { withFreeHand } from "./freehand.ts";
import { freshParts } from "./parts.ts";
import { CAP, SLEEVE, withShoulder } from "./shoulder.ts";
import { AROUND } from "./sleeves.ts";

const { delivery, changes } = readAdopted("honor-plumbum-mitschueler", new URL("./", import.meta.url));
const before = withFreeHand(withBooks(withSmile((await planFigure(delivery, changes)).source))), after = withShoulder(before), RING = AROUND + 1;
const build = (source: Source) => { const parts = freshParts(source); return { part: parts.get("aermel")!, vest: parts.get("weste")!, pose: poser(source) }; }, old = build(before), fresh = build(after);
type Built = typeof old;
/** Reihen des Ärmels vom Armloch bis zur Mitte des Oberarms */
const MIDDLE = 34, STEP = 2;
/** Der Ärmel des Arms, der sich hebt, steht im Teil vorn */
const point = (list: ArrayLike<number>, i: number) => new Vector3().fromArray(list, i * 3);

/** Schmalste Stelle quer durch den Ärmel, je Reihe, in Millimetern */
function widths({ part, pose }: Built, clip: string, at: number): number[] {
  const points = bend(part, pose({ clip, at })), rings = Array.from({ length: MIDDLE / STEP + 2 }, (_, r) => Array.from({ length: AROUND }, (_, c) => point(points, r * STEP * RING + c)));
  const middles = rings.map((ring) => ring.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(AROUND));
  return rings.slice(1, -1).map((ring, i) => {
    const along = middles[i + 2]!.clone().sub(middles[i]!).normalize(), x = new Vector3(0, 0, 1).cross(along).normalize(), y = along.clone().cross(x);
    return Math.min(...Array.from({ length: 12 }, (_, k) => { const way = x.clone().multiplyScalar(Math.cos((k * Math.PI) / 12)).addScaledVector(y, Math.sin((k * Math.PI) / 12)), far = ring.map((p) => p.dot(way)); return (Math.max(...far) - Math.min(...far)) * 1000; }));
  });
}
const thinnest = (sleeve: Built, clip: string, at: number) => { const all = widths(sleeve, clip, at); return Math.min(...all) / all.at(-1)!; };
const RAISED = [["winken", [0.15, 0.2, 0.4, 0.6, 0.8]], ["reach", [0.5]], ["punkte-zaehlen", [0.1, 0.4]], ["talk", [0.4]]] as const, each = (check: (clip: string, at: number) => void) => { for (const [clip, times] of RAISED) for (const at of times) check(clip, at); };

test("FA-E-35: Honors Ärmel ist am gehobenen Arm nirgends dünner als in der Mitte des Oberarms", () => {
  each((clip, at) => { const part = thinnest(fresh, clip, at); assert.ok(part > 0.97, `${clip} bei ${at}: ${(part * 100).toFixed(0)} % der Mitte`); });
});

test("FA-E-35: Gegenprobe, ohne die zwei Gelenke an der Schulter fällt Honors Ärmel im Winken zusammen", () => {
  const part = thinnest(old, "winken", 0.6);
  assert.ok(part < 0.85, `noch ${(part * 100).toFixed(0)} % der Mitte`);
});

test("FA-E-35: Honors Ärmel rutscht am gehobenen Arm nicht aus dem Armloch der Weste", () => {
  const { part, vest, pose } = fresh, count = vest.position.length / 3;
  /** Zu jedem Punkt am Anfang des Ärmels der nächste der Weste */
  const pairs = Array.from({ length: AROUND }, (_, c) => { const p = point(part.position, c); let best = 0, near = Infinity; for (let i = 0; i < count; i++) { const far = point(vest.position, i).distanceTo(p); if (far < near) { near = far; best = i; } } return { c, best, near }; });
  each((clip, at) => { const moved = pose({ clip, at }), sleeve = bend(part, moved), cloth = bend(vest, moved); for (const { c, best, near } of pairs) { const slip = Math.abs(point(sleeve, c).distanceTo(point(cloth, best)) - near) * 1000; assert.ok(slip < 1, `${clip} bei ${at}, Spalte ${c}: ${slip.toFixed(1)} mm`); } });
});

test("FA-E-35: Honors Arm bewegt sich wie zuvor, neu sind nur die Spuren der zwei Gelenke", () => {
  after.clips.forEach((clip, c) => {
    const known = before.clips[c]!.tracks;
    assert.deepEqual(clip.tracks.slice(0, known.length), known);
    for (const track of clip.tracks.slice(known.length)) assert.match(track.name, new RegExp(`^(${CAP}|${SLEEVE})\\.`));
  });
});
