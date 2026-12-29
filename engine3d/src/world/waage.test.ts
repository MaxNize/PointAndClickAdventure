// Die Waage und Vitas Dinge (K1-R08), gerechnet aus Inhalt, beigabe.json und gebauten Modellen: Auf der Schale liegt, was der Text sagt, die Schalen
// hängen in jeder Lage frei und senkrecht, und jeder Klickkörper deckt seinen Graukasten.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { readGauge } from "@engine/core/state/gauges.ts";
import { Box3, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import alchemiebuch from "../../assets-src/alchemiebuch/index.ts";
import dinge from "../../assets-src/vitas-dinge/index.ts";
import waage from "../../assets-src/waage/index.ts";
import { STOP } from "../../assets-src/waage/masse.ts";
import wolltuch from "../../assets-src/wolltuch/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createDriveTarget } from "./applyDrives.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel1!), world = game.worlds.get("zimmer")!, { def } = game.content.rooms.get("zimmer")!;
const THINGS = { pruefungspreis: "waage-medaille", wolltuch: "waage-tuch", alchemiebuch: "waage-buch", haarspange: "waage-spange" };
const stateOf = (flags: string[]) => ({ room: "zimmer", flags: new Set(["kapitel1.begonnen", ...flags]), inventory: new Map() }) as unknown as Parameters<typeof evalCondition>[1];
const partsAt = (flags: string[]): string[] => Object.entries(def.parts ?? {}).filter(([name, { visibleIf }]) => name.startsWith("waage-") && visibleIf && evalCondition(visibleIf, stateOf(flags))).map(([name]) => name);
const onScale = (items: readonly string[]) => items.map((item) => `scale.schuld.on.${item}`), W3 = "zeit.s2w3";

test("FA-E-41: Auf jedem Weg durch den Tausch zeigt die rechte Schale genau, was auf der Waage liegt", () => {
  const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }: { name: string }) => name.startsWith("r08-")), out: string[] = [];
  assert.ok(ways.length >= 7);
  for (const { name, way } of ways) playWay(game, way, ({ flags }: { flags: string[] }, step: number) => {
    const lies = partsAt(flags).filter((p) => Object.values(THINGS).includes(p)).sort(), here = flags.includes(W3) && !flags.includes("k1.r08.gegeben");
    const wanted = Object.entries(THINGS).filter(([item]) => here && flags.includes(onScale([item])[0]!)).map(([, part]) => part).sort();
    if (lies.join() !== wanted.join()) out.push(`${name}, Schritt ${step + 1}: rechts liegt „${lies.join()}“ statt „${wanted.join()}“`);
  });
  assert.deepEqual(out, []);
});

const build = async (asset: typeof waage): Promise<Object3D> => { const root: Object3D = await asset.build(createKit(asset.id).kit); root.updateMatrixWorld(true); return root; };
/** Was zu viel ist: Mehr als zwei Dinge liegen nie auf der Schale, denn bei zu viel legt Vita nichts dazu */
const HEAVY = [["pruefungspreis", "alchemiebuch"], ["pruefungspreis", "haarspange"], ["wolltuch", "alchemiebuch"], ["wolltuch", "haarspange"]], BEAM = "pivot:waage-balken";
const drivesOf = () => createRoomDrives(world, def, undefined, undefined, undefined, (name, state) => readGauge(game.content, state, name));
const scale = await build(waage), things = await build(dinge), node = (name: string): Object3D => scale.getObjectByName(name)!;
const meshes = (root: Object3D, skip: (o: Object3D) => boolean = () => false): Mesh[] => { const out: Mesh[] = [], walk = (o: Object3D) => { if (skip(o) || o.name.startsWith("hotspot:")) return; if ((o as Mesh).isMesh) out.push(o as Mesh); o.children.forEach(walk); }; walk(root); return out; };
const points = (list: Mesh[]): Vector3[] => list.flatMap((m) => { const p = m.geometry.attributes.position!; return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });

test("FA-E-40: Die Schalen hängen in jeder Lage senkrecht und berühren nichts", () => {
  const pans = ["pivot:waage-schale-links", "pivot:waage-schale-rechts"], up = new Vector3(), still = points(meshes(node("part:waage"), (o) => o.name === "pivot:waage-balken" || o.name === "part:waage-gold-daneben"));
  const free = (where: string) => {
    scale.updateMatrixWorld(true);
    for (const name of pans) {
      up.set(0, 1, 0).transformDirection(node(name).matrixWorld);
      assert.ok(up.y > 0.99999, `${where}: ${name} hängt schief`);
      const box = new Box3(), list = meshes(node(name)); for (const p of points(list)) box.expandByPoint(p);
      assert.ok(!still.some((p) => box.containsPoint(p)), `${where}: ${name} stößt an Säule, Fuß oder Hocker`);
    }
  };
  const drives = drivesOf(), target = createDriveTarget(drives, (name) => scale.getObjectByName(name)), at = (items: readonly string[]) => stateOf([W3, ...onScale(items)]);
  for (const [items, down] of [[[], 1], [["alchemiebuch"], 1], [["haarspange"], 1], [["pruefungspreis"], 0], ...HEAVY.map((h) => [h, -1] as const), [["splitter"], -1]] as [string[], number][]) {
    drives.sync(at(items), { snap: true }); target(); free(items.join());
    assert.equal(Math.sign(Math.round(node(BEAM).rotation.z * 1000)), down, `${items.join()}: falsche Seite unten`);
  }
  // Auch während die Feder schwingt
  drives.sync(at([]), { snap: true }); drives.sync(at(["splitter"])); for (let i = 0; i < 40; i++) { drives.update(0.05); target(); free(`Schwung ${i}`); }
  // Jede Neigung zwischen den Anschlägen
  for (let deg = -STOP; deg <= STOP; deg += 4) { const a = (deg * Math.PI) / 180; node(BEAM).rotation.z = a; for (const p of pans) node(p).rotation.z = -a; free(`${deg} Grad`); }
});

test("FA-E-67: Kein Schwung reicht bis zum Anschlag, auch nicht, wenn jemand im Takt auflegt und herunternimmt", () => {
  const tilt = (d: ReturnType<typeof drivesOf>) => Math.abs((d.offsets.get(BEAM)?.rz ?? 0) * 180 / Math.PI), LOADS = [[], ["haarspange"], ["alchemiebuch"], ["pruefungspreis"], ...HEAVY, ["splitter"]];
  let most = 0;
  for (const from of LOADS) for (const to of LOADS) for (const pause of [0.2, 0.4, 0.55, 0.59, 0.65, 0.8, 1.2, 3]) {
    const drives = drivesOf(); drives.sync(stateOf([W3, ...onScale(from)]), { snap: true });
    for (let n = 0; n < 8; n++) { drives.sync(stateOf([W3, ...onScale(n % 2 ? from : to)])); for (let t = 0; t < pause; t += 0.02) { drives.update(0.02); most = Math.max(most, tilt(drives)); } }
  }
  assert.ok(most < STOP - 0.2, `${most.toFixed(1)} Grad, der Anschlag liegt bei ${STOP}`);
  assert.ok(most > 20, `nur ${most.toFixed(1)} Grad, das wirkt schwach`);
});

test("FA-E-67: Zwei Dinge auf der Schale liegen übereinander oder nebeneinander, nie ineinander", async () => {
  // Eigenes Modell: Ein neues Ziel nimmt die Lage, die es vorfindet, als Ruhelage
  const own = await build(waage), drives = drivesOf(), target = createDriveTarget(drives, (name) => own.getObjectByName(name)), boxOf = (item: string) => { const box = new Box3(); for (const p of points(meshes(own.getObjectByName(`part:${THINGS[item as keyof typeof THINGS]}`)!))) box.expandByPoint(p); return box; };
  for (const [a, b] of [...HEAVY, ["alchemiebuch", "haarspange"]] as [string, string][]) {
    drives.sync(stateOf([W3, ...onScale([a, b])]), { snap: true }); target(); own.updateMatrixWorld(true);
    const size = boxOf(a).intersect(boxOf(b)).getSize(new Vector3());
    // Stoff und Leder geben nach: Bis zu 9 mm sinkt etwas ein
    assert.ok(Math.min(size.x, size.y, size.z) < 0.009, `${a} und ${b} stecken ${size.toArray().map((v) => (v * 1000).toFixed(0)).join(" × ")} mm ineinander`);
  }
});

test("FA-E-40: Klickkörper decken ihre Graukästen", () => {
  const out: string[] = [];
  for (const [root, id] of [[scale, "waage"], [things, "vitas-dinge"]] as const) for (const g of world.assets.find((a) => a.id === id)!.grey!) {
    if (!g.hotspot) continue;
    const body = new Box3().setFromObject(root.getObjectByName(`hotspot:${g.hotspot}`)!), half = new Vector3(...g.box).multiplyScalar(0.5), grey = new Box3(new Vector3(...g.at).sub(half), new Vector3(...g.at).add(half));
    if (!body.clone().expandByScalar(0.001).containsBox(grey)) out.push(`${g.hotspot} deckt ${g.box.join(" × ")} nicht`);
  }
  assert.deepEqual(out, []);
});

const materials = (root: Object3D): string[] => [...new Set(meshes(root).map((m) => (m.material as { name: string }).name.replace(/^mat:/, "")))].sort();
test("FA-E-41: Das Gold auf der Schale ist warm: Gelbes Gold würde im blauen Licht des Kapitels grünlich", () => {
  assert.deepEqual(materials(node("part:waage-gold")), ["leuchten-gold", "leuchten-kupfer", "messing"]);
  assert.deepEqual(materials(node("part:waage-gold-daneben")), ["messing"]);
  const share = meshes(node("part:waage-gold")).map((m) => [m, m.geometry.index!.count] as const), all = share.reduce((sum, [, n]) => sum + n, 0), own = share.reduce((sum, [m, n]) => sum + (m.userData.glow ? n : 0), 0);
  assert.ok(own > 0.6 * all, "das meiste leuchtet selbst, nur so bleibt der Ton");
  for (const m of meshes(node("part:waage-gold")).filter((m) => (m.material as { name: string }).name.endsWith("messing"))) {
    const wear = m.geometry.attributes.color!, most = Math.max(...Array.from({ length: wear.count }, (_, i) => wear.getY(i)));
    assert.ok(most < 0.05, "blanke Kanten von Messing sind gelb wie Gold");
  }
});

test("FA-G-02: Im Inventar sind Tuch und Buch an Umriss und Farbe zu unterscheiden", async () => {
  const cloth = await build(wolltuch), book = await build(alchemiebuch);
  const widthAt = (root: Object3D, from: number, to: number) => { const box = new Box3().setFromObject(root), high = box.max.y - box.min.y, xs = points(meshes(root)).filter((p) => p.y >= box.min.y + high * from && p.y <= box.min.y + high * to).map((p) => p.x); return Math.max(...xs) - Math.min(...xs); };
  assert.ok(widthAt(cloth, 0.85, 1) < 0.75 * widthAt(cloth, 0, 0.3), "das Tuch fällt oben gerafft, unten weit");
  assert.ok(widthAt(book, 0.7, 0.85) > 0.95 * widthAt(book, 0.1, 0.3), "das Buch bleibt ein Rechteck");
  assert.ok(materials(book).includes("gummi") && !materials(book).includes("pappe"), "dunkler Deckel, von jeder Seite gleich");
  const tones = meshes(cloth).filter((m) => (m.material as { name: string }).name.endsWith("papier")).flatMap((m) => { const c = m.geometry.attributes.color!; return Array.from({ length: c.count }, (_, i) => c.getW(i)); });
  assert.ok(Math.max(...tones) > 0.9 && Math.min(...tones) < 0.1, "heller Stoff mit dunklen Webstreifen");
});
