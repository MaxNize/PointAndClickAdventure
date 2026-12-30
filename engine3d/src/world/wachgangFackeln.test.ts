// Fackeln im Wachgang: Alles an einer Fackel geht zusammen an und aus, und wo man sich versteckt, kommt ihr Licht nicht hin.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DoubleSide, type Material, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import { NICHE, PIER, PIERS } from "../../assets-src/wachgang-huelle/plan.ts";
import { BASKET, TONGUES } from "../../assets-src/wachgang-fackeln/torch.ts";
import gap from "../../assets-src/wachgang-luecke/index.ts";
import { PASSES } from "../../tools/licht/albedo.ts";

type Signal = { when: unknown; drives: Record<string, string>[] };
type Lamp = { position: [number, number, number]; intensity: number; range: number; decay: number };
const read = <T>(path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8")) as T, world = <T>(file: string) => read<T>(`world3d/wachgang/${file}.json`);
const { emitters, signals: flames } = world<{ emitters: Record<string, { effect: string; node: string; rate: number }>; signals: Record<string, Signal> }>("emitters");
const { sounds, signals: tones } = world<{ sounds: Record<string, { sound: string; node?: string; gain: number }>; signals: Record<string, Signal> }>("sounds");
const lamps = world<{ lights: Record<string, Lamp> }>("lights").lights, parts = world<{ parts: Record<string, { drives: Record<string, string>[] }> }>("dinge").parts;
const room = read<{ parts: Record<string, { visibleIf: unknown }>; hotspots: Record<string, { walkTo: { x: number; y: number } }> }>("content/rooms/wachgang/room.json");
const TORCHES = [1, 2, 3, 4], all = [flames, tones, ...["licht", "effekte"].map((f) => world<{ signals: Record<string, Signal> }>(f).signals)].flatMap((s) => Object.values(s));
/** Die Bedingungen aller Signale, die `name` antreiben */
const when = (kind: string, name: string) => all.filter((s) => s.drives.some((d) => d[kind] === name)).map((s) => s.when);

test("FA-E-34 Flamme, Glut, Licht und Klang jeder Fackel gehen gemeinsam an und aus", () => {
  for (const n of TORCHES) {
    const burns = room.parts[`fackel-${n}-brennt`]!.visibleIf as { not: unknown }, flame = `flamme-${n}`, node = `emit:${flame}`;
    assert.deepEqual(parts[`fackel-${n}-brennt`]!.drives, [{ do: "show", node: `part:fackel-${n}-brennt` }], `Glut ${n}`);
    for (const [kind, name] of [["emitter", flame], ["light", `fackel-${n}`], ["sound", flame]] as const) assert.deepEqual(when(kind, name), [burns], `${kind} ${name}`);
    assert.deepEqual(when("sound", `${flame}-erlischt`), [burns.not], "Das Erlöschen klingt nicht genau dann, wenn sie ausgeht");
    assert.deepEqual([emitters[flame]!.effect, emitters[flame]!.node, sounds[flame]!.node, sounds[`${flame}-erlischt`]!.node], ["flame", node, node, node]);
    assert.ok(emitters[flame]!.rate > 0, `${flame} brennt nicht`);
  }
  assert.equal(new Set(TORCHES.map((n) => sounds[`flamme-${n}`]!.sound)).size, 4, "Zwei Fackeln knacken im Gleichtakt");
});
test("FA-E-34 Jede brennende Fackel hat drei helle Zungen, die am Flag der Flamme hängen und immer über die Scheite ragen", () => {
  for (const n of TORCHES) for (const [side, [, low]] of Object.entries(TONGUES)) {
    const name = `zunge-${n}-${side}`, { effect, node, rate } = emitters[name]!;
    assert.deepEqual([effect, node, when("emitter", name)], ["candle", `emit:${name}`, when("emitter", `flamme-${n}`)], name);
    // `candle` ist 1,7-mal so hoch wie breit und atmet, die Spitze liegt nie tiefer als bei 52 Prozent der Höhe. Die Scheite enden 11 cm über dem Rand.
    assert.ok(low + rate * 1.7 * 0.52 > BASKET.rim + 0.11, `${name} verschwindet hinter den Scheiten`);
  }
  assert.equal(Object.keys(emitters).length, TORCHES.length * (1 + Object.keys(TONGUES).length));
});
test("FA-E-34 Kein Flackern hängt an der Schicht einer Fackel", () => {
  for (const s of all) if (s.drives.some((d) => /^fackel-/.test(d.light ?? ""))) assert.ok(s.drives.every((d) => d.do === "light"), JSON.stringify(s.drives));
});

const cloths: Mesh[] = [], ray = new Raycaster();
{
  const root = gap.build(createKit(gap.id).kit) as Object3D;
  root.updateMatrixWorld(true);
  // Durch Gemaltes geht beim Backen Licht hindurch.
  root.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m && !/^hotspot:/.test((o.userData.name as string | undefined) ?? o.name) && !PASSES.test(m.name.replace("mat:", ""))) { m.side = DoubleSide; cloths.push(o as Mesh); } });
}
/** Steht ein Pfeiler dazwischen? Die Nischen sind offen, ihre Wangen nicht. */
const solid = ({ x, z }: Vector3) => z < PIER.front && z > PIER.front - PIER.deep && PIERS.some((p, i) => Math.abs(x - p) < PIER.half && !((NICHE.piers as readonly number[]).includes(i) && Math.abs(x - p) < NICHE.half && z > PIER.front - NICHE.deep));
/** Direktes Licht aller brennenden Fackeln an einem Punkt, gerechnet wie die Lampe im Spiel */
function light(at: Vector3): number {
  return TORCHES.reduce((sum, n) => {
    const { position, intensity, range, decay } = lamps[`fackel-${n}`]!, from = new Vector3(...position), far = from.distanceTo(at);
    ray.set(from, at.clone().sub(from).normalize()); ray.far = far;
    const hidden = far > range || Array.from({ length: 60 }, (_, i) => from.clone().lerp(at, i / 60)).some(solid) || ray.intersectObjects(cloths, false).length > 0;
    return sum + (hidden ? 0 : intensity * far ** -decay * (1 - (far / range) ** 4) ** 2);
  }, 0);
}
test("FA-E-34 In den dunklen Bögen und in der Lücke ist es höchstens ein Drittel so hell wie in den Kreisen der Wächter", () => {
  const mean = (points: Vector3[]) => points.reduce((s, p) => s + light(p), 0) / points.length, ys = [0.5, 1, 1.5];
  const rings = read<{ figures: { zone: { x: number; y: number; radius: number } }[] }>("content/rounds/r05-wache.json").figures.flatMap(({ zone: { x, y, radius } }) =>
    Array.from({ length: 24 }, (_, i) => new Vector3((x + radius * 0.7 * Math.cos(i / 3.8)) / 200, 1, (y + radius * 0.7 * Math.sin(i / 3.8)) / 200)));
  const bright = mean(rings), { x, y } = room.hotspots["hotspot-luecke"]!.walkTo, inside = PIER.front - NICHE.deep / 2;
  const places = { "Bogen 1": [PIERS[0], inside], "Bogen 3": [PIERS[2], inside], Lücke: [x / 200, y / 200] } as const;
  for (const [name, [px, pz]] of Object.entries(places)) { const dark = mean(ys.flatMap((h) => [-0.06, 0, 0.1].map((side) => new Vector3(px + side, h, pz)))); assert.ok(dark < bright / 3, `${name}: ${dark.toFixed(2)} gegen ${bright.toFixed(2)}`); }
});
