// Die Waage und Vitas Dinge (K1-R08), gerechnet aus Inhalt, beigabe.json und gebauten Modellen: Auf der Schale liegt, was der Text sagt, die Schalen
// hängen in jeder Lage frei und senkrecht, und jeder Klickkörper deckt seinen Graukasten.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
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
/** Die Lagen des Balkens schließen sich aus: Ihre Drehungen würden sich sonst addieren */
const POSES = ["waage-schief", "waage-halb-buch", "waage-halb-spange", "waage-gleich", "waage-gold"];

test("FA-E-41: Auf jedem Weg durch den Tausch liegt rechts genau, was fehlt", () => {
  const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }: { name: string }) => name.startsWith("r08-")), out: string[] = [], seen = new Set<string>();
  assert.ok(ways.length >= 6);
  for (const { name, way } of ways) {
    const owned = new Set<string>();
    playWay(game, way, ({ flags, inventory }: { flags: string[]; inventory: Record<string, number> }, step: number) => {
      const has = new Set(Object.keys(inventory).filter((item) => inventory[item]! > 0)), parts = partsAt(flags);
      for (const item of Object.keys(THINGS)) if (has.has(item)) owned.add(item);
      if (!flags.includes("zeit.s2w3")) { if (parts.length) out.push(`${name}, Schritt ${step + 1}: ${parts.join()} nach dem Tausch`); return; }
      const given = flags.includes("k1.r08.gegeben"), missing = Object.entries(THINGS).filter(([item]) => !given && owned.has(item) && !has.has(item)).map(([, part]) => part);
      const lies = parts.filter((p) => Object.values(THINGS).includes(p)), poses = parts.filter((p) => POSES.includes(p));
      if (lies.sort().join() !== missing.sort().join()) out.push(`${name}, Schritt ${step + 1}: rechts liegt „${lies.join()}“, es fehlt „${missing.join()}“`);
      if (poses.length !== 1) out.push(`${name}, Schritt ${step + 1}: Lagen ${poses.join()}`);
      for (const p of poses) seen.add(p);
    });
  }
  assert.deepEqual(out, []);
  assert.deepEqual(POSES.filter((p) => !seen.has(p) && p !== "waage-gold"), []);
});

const build = async (asset: typeof waage): Promise<Object3D> => { const root: Object3D = await asset.build(createKit(asset.id).kit); root.updateMatrixWorld(true); return root; };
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
  const drives = createRoomDrives(world, def), target = createDriveTarget(drives, (name) => scale.getObjectByName(name)), G = ["zeit.s2w3"];
  for (const [where, flags, down] of [["schief", G, 1], ["Buch", [...G, "k1.r08.schale-buch"], 1], ["Spange", [...G, "k1.r08.schale-spange"], 1], ["gleich", [...G, "k1.r08.gleich"], 0], ["Gold", [...G, "k1.r08.splitter"], -1]] as const) {
    drives.sync(stateOf([...flags]), { snap: true }); target(); free(where);
    assert.equal(Math.sign(Math.round(node("pivot:waage-balken").rotation.z * 1000)), down, `${where}: falsche Seite unten`);
  }
  // Auch während die Feder schwingt
  drives.sync(stateOf([...G, "k1.r08.gleich"])); for (let i = 0; i < 40; i++) { drives.update(0.05); target(); free(`Schwung ${i}`); }
  // Jede Neigung zwischen den Anschlägen, falls die Waage später Werte misst
  for (let deg = -STOP; deg <= STOP; deg += 4) { const a = (deg * Math.PI) / 180; node("pivot:waage-balken").rotation.z = a; for (const p of pans) node(p).rotation.z = -a; free(`${deg} Grad`); }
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
