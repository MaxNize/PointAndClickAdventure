// Die Prüfungsaufgaben (K1-R05), gerechnet aus Inhalt, beigabe.json und gebautem Modell: Auf jedem Weg liegt genau eine Form von Schwefel in der
// Schale, auch während sie wechselt, und die Schalen stehen frei auf dem Tisch des Prologs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { Box3, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import aufgaben from "../../assets-src/pruefungsaufgaben/index.ts";
import { FLOOR, RIGHT, RIM } from "../../assets-src/pruefungsaufgaben/masse.ts";
import { devices } from "../../assets-src/pruefungstisch/geraete.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createDriveTarget } from "./applyDrives.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel1!), world = game.worlds.get("pruefungssaal")!, { def } = game.content.rooms.get("pruefungssaal")!;
const stateOf = (flags: string[]) => ({ room: "pruefungssaal", flags: new Set(["kapitel1.begonnen", ...flags]), inventory: new Map() }) as unknown as Parameters<typeof evalCondition>[1];
const partsAt = (flags: string[]): string[] => Object.entries(def.parts ?? {}).filter(([, { visibleIf }]) => !visibleIf || evalCondition(visibleIf, stateOf(flags))).map(([name]) => name);
/** Formen, die einander ausschließen. Trübes und Schmutz liegen nur auf der weichen Masse, der Goldrand nur um reinen Schwefel. */
const FORMS = ["r05-schwefel", "r05-klumpen", "r05-weich", "r05-rein"], WITH: Record<string, string> = { "r05-truebe": "r05-weich", "r05-schmutz": "r05-weich", "r05-gold": "r05-rein" };

/** Alle Stände der Prüfung in der Reihenfolge, in der die Wege sie durchlaufen, von der ersten Szene bis zur Lösung */
const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }: { name: string }) => name.startsWith("r05-")).map(({ name, way }: { name: string; way: unknown }) => {
  const steps: string[][] = [];
  playWay(game, way, ({ flags }: { flags: string[] }) => { if (flags.includes("zeit.s1w19")) steps.push([...flags]); });
  return { name, steps };
});

/** Ist die Aufgabe gelöst, ist die Schale leer oder zeigt das reine Stück */
function faults(parts: string[], solved: boolean): string[] {
  const forms = FORMS.filter((p) => parts.includes(p)), count = forms.length === 1 || (solved && !forms.length), metals = parts.filter((p) => p.startsWith("r05-kupfer")).length;
  return [
    ...(count ? [] : [forms.join() || "leer"]), ...(metals === 1 ? [] : [`${metals} Mal Kupfer und Zinn`]),
    ...Object.entries(WITH).filter(([p, on]) => parts.includes(p) && !parts.includes(on)).map(([p, on]) => `${p} ohne ${on}`),
    ...(parts.includes("r05-truebe") && parts.includes("r05-schmutz") ? ["Schmutz schwimmt und liegt am Rand"] : []),
  ];
}

test("FA-E-41: In jedem Zustand ist genau eine Form von Schwefel zu sehen", () => {
  const out: string[] = [], seen = new Set<string>();
  assert.ok(ways.length >= 6);
  for (const { name, steps } of ways) for (const [i, flags] of steps.entries()) {
    const parts = partsAt(flags);
    for (const p of parts) seen.add(p);
    out.push(...faults(parts, flags.includes("k1.r05.geloest")).map((fault) => `${name}, Schritt ${i + 1}: ${fault}`));
  }
  assert.deepEqual(out, []);
  assert.deepEqual([...FORMS, ...Object.keys(WITH), "r05-kupfer-getrennt"].filter((p) => !seen.has(p)), [], "kommt auf keinem Weg vor");
});

test("FA-E-40: Die Kupferfigur des Prologs, die in die rechte Schale ragte, ist in der Prüfung fort", () => {
  const { start } = JSON.parse(readFileSync(path.join(ROOT, "kapitel1/schicht.json"), "utf8")) as { start: { flags: string[] } };
  const kept = (flags: string[]) => partsAt([...flags, "zeit.s1w19", "k1.r05.begonnen"]).filter((p) => p.startsWith("kupfer-"));
  assert.ok(kept([]).length > 0, "ohne Prolog stünde sie da, sonst prüft dieser Test nichts");
  assert.deepEqual(kept(start.flags), []);
});

const root: Object3D = await aufgaben.build(createKit(aufgaben.id).kit), node = (name: string) => root.getObjectByName(name);
root.updateMatrixWorld(true);
const boxOf = (name: string): Box3 => new Box3().setFromObject(node(name)!, true);

test("FA-E-41: Auch im Wechsel stecken keine zwei Formen von Schwefel ineinander", () => {
  const drives = createRoomDrives(world, def), target = createDriveTarget(drives, node), out = new Set<string>(), step = 1 / 30;
  let most = 0, changes = 0;
  for (const { name, steps } of ways) for (const [i, flags] of steps.entries()) {
    drives.sync(stateOf(flags), { snap: i === 0 }); changes++;
    for (let t = 0; t < 2.4; t += step) {
      drives.update(step); target(); root.updateMatrixWorld(true);
      // Was höchstens 1,2 cm hoch ist, liegt flach am Schalenboden und kommt oder geht gerade
      const up = FORMS.filter((p) => node(`part:${p}`)!.visible && boxOf(`pivot:${p}`).max.y > FLOOR + 0.012);
      most = Math.max(most, up.length);
      if (up.length > 1) out.add(`${name}, Schritt ${i + 1}, ${t.toFixed(2)} s: ${up.join(" in ")}`);
    }
  }
  assert.ok(changes > 20 && most === 1, `${changes} Wechsel, höchstens ${most} Formen`);
  assert.deepEqual([...out], []);
});

test("FA-E-40: Beide Schalen stehen auf dem Tisch, berühren kein anderes Gerät, und der Inhalt bleibt in der Schale", () => {
  const at = world.assets.find((a) => a.id === "pruefungsaufgaben")!, table = world.assets.find((a) => a.id === "pruefungstisch")!, [dx, dz] = [0, 1].map((i) => (table.at![i]! - at.at![i]!) / 200) as [number, number];
  const points = (o: Object3D): Vector3[] => { const out: Vector3[] = []; o.traverse((m) => { const p = (m as Mesh).geometry?.attributes.position; for (let i = 0; p && i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }); return out; };
  const own = points(node("part:r05-tisch")!), cell = (v: Vector3) => [v.x, v.y, v.z].map((q) => Math.round(q / 0.006)).join(), taken = new Set(own.map(cell));
  assert.ok(Math.abs(Math.min(...own.map((p) => p.y))) < 1e-4, "schwebt oder steckt im Tisch");
  const hits = Object.values(devices(createKit("pruefungstisch").kit)).flat().flatMap((g) => { const p = g.attributes.position!; return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i) + dx, p.getY(i) - at.elevation!, p.getZ(i) + dz)); }).filter((v) => taken.has(cell(v)));
  assert.equal(hits.length, 0, `berührt ein Gerät bei ${hits[0]?.toArray().map((v) => v.toFixed(3)).join(" / ")}`);
  // Der Boden der Schale ist 9 mm dick, so tief darf ein schräger Kristall darin stecken
  for (const p of [...FORMS, "r05-truebe", "r05-schmutz"]) for (const v of points(node(`pivot:${p}`)!)) assert.ok(Math.hypot(v.x - RIGHT, v.z) < RIM.r && v.y > FLOOR - 0.008, `${p} ragt aus der Schale`);
});

test("FA-E-40: Der Klickkörper deckt die Graukästen und ist höchstens 6 cm größer", () => {
  const want = new Box3(), have = boxOf("hotspot:hotspot-aufgabe");
  for (const { box, at, hotspot } of world.assets.find((a) => a.id === "pruefungsaufgaben")!.grey!) if (hotspot) want.union(new Box3().setFromCenterAndSize(new Vector3(...at), new Vector3(...box)));
  assert.ok(have.clone().expandByScalar(0.001).containsBox(want), "kleiner als die Kästen");
  assert.ok(want.clone().expandByScalar(0.06).containsBox(have), "zu groß");
});
