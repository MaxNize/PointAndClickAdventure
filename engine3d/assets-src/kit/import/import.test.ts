// Gelieferte Figur → Asset: Es geht nichts verloren, nichts kommt dazu, und jede Rolle ist bestimmt.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Mesh, SkinnedMesh } from "three";
import { loadFigure, trianglesOf } from "../../../tools/check/figure.ts";
import { pairErrors } from "../../../tools/check/figurePair.ts";
import { finer, type TestGlb } from "../../../tools/check/testFine.ts";
import { buildAsset } from "../export.ts";
import { withMop } from "../../domus-lignum-hausmeister/mopp.ts";
import { CHANGES_FILE, fineFile, readAdopted, readDelivery, sha256, type Changes, type Delivery } from "./delivery.ts";
import type { Extension } from "./extend.ts";
import { defineFigure, NEEDED, planFigure, planFine } from "./figure.ts";
import { readFigure, type Source } from "./read.ts";
import { netsOf, roleOf } from "./roles.ts";
import { piecesOf } from "./hairUv.ts";
import { withUv } from "./uv.ts";

const folder = (id: string) => new URL(`../../${id}/`, import.meta.url), read = (id: string) => readAdopted(id, folder(id));
const NONE: Changes = { schemaVersion: 1, parts: {} };
/** GLB mit geändertem JSON-Teil. */
function edited(glb: Uint8Array, change: (json: { nodes: { name: string }[] }) => void): Uint8Array {
  const bytes = Buffer.from(glb), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString()) as { nodes: { name: string }[] };
  change(json);
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]), out = Buffer.concat([bytes.subarray(0, 20), head, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8); out.writeUInt32LE(head.length, 12);
  return out;
}

for (const id of ["cura-lana-adoptivmutter", "domus-lignum-hausmeister"]) test(`FA-E-35: ${id}: jede Fläche der Quelle kommt genau einmal an, auch bewegt, und zweimal gebaut sind es dieselben Bytes`, async () => {
  const { delivery, changes } = read(id), plan = await planFigure(delivery, changes), nets = plan.nets, { glb } = await buildAsset(defineFigure(plan)), again = await buildAsset(defineFigure(await planFigure(delivery, changes)));
  assert.ok(Buffer.from(glb).equals(Buffer.from(again.glb)), "andere Bytes");
  const ours = await loadFigure(glb), theirs = await loadFigure(delivery.glb), start = (list: SkinnedMesh[]) => { let n = 0; return new Map(list.map((m) => { const at = n; n += m.geometry.attributes.position.count; return [m, at]; })); };
  const from = start(theirs.meshes), to = start(ours.meshes), pairs: [number, number][] = [], used = new Set<string>();
  for (const net of nets) {
    const mesh = ours.meshes.find((m) => m.name === net.name)!;
    let at = 0;
    for (const part of net.parts) {
      const source = theirs.meshes.find((m) => (m.material as { name: string }).name === part)!, index = source.geometry.index!;
      for (let i = 0; i < index.count; i++) pairs.push([from.get(source)! + index.getX(i), to.get(mesh)! + mesh.geometry.index!.getX(at + i)]);
      at += index.count;
      assert.ok(!used.has(part), `${part} doppelt`); used.add(part);
    }
    assert.equal(at, mesh.geometry.index!.count, net.name);
  }
  assert.equal(used.size, theirs.meshes.length);
  // Clips samt Skalierung und Schrittlänge vollständig
  assert.deepEqual(ours.clips.map((c) => [c.name, c.tracks.length, c.userData]), theirs.clips.map((c) => [c.name, c.tracks.length, c.userData]));
  // Gang und Requisiten setzt der Import neu (gait.test.ts). Hier zählt, dass die Netze derselben Bewegung gleich folgen.
  theirs.clips.splice(0, Infinity, ...plan.source.clips);
  for (const [clip, t] of [["idle", 1], ["walk", 0.3], ["reach", 0.35], ["talk", 2]] as const) {
    const a = theirs.points(clip, t), b = ours.points(clip, t), off = pairs.reduce((most, [i, k]) => Math.max(most, Math.hypot(a[i * 3] - b[k * 3], a[i * 3 + 1] - b[k * 3 + 1], a[i * 3 + 2] - b[k * 3 + 2])), 0);
    assert.ok(off < 1e-4, `${clip}: ${(off * 1000).toFixed(2)} mm daneben`);
  }
});

test("FA-E-35: UV in Metern: keine Fläche ist zusammengefallen oder gestreckt, Haar läuft mit U entlang der Strähne", async () => {
  const { delivery, changes } = read("cura-lana-adoptivmutter"), root = (await loadFigure((await buildAsset(defineFigure(await planFigure(delivery, changes)))).glb)).root, meshes = new Map<string, Mesh>();
  root.traverse((o) => { if ((o as Mesh).isMesh) meshes.set(o.name, o as Mesh); });
  for (const name of ["stoff-dunkel", "leder-dunkel", "haar"]) {
    const { position, uv } = meshes.get(name)!.geometry.attributes, index = meshes.get(name)!.geometry.index!;
    let flat = 0, real = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)), e = [b, c].map((v) => [position.getX(v) - position.getX(a), position.getY(v) - position.getY(a), position.getZ(v) - position.getZ(a)]);
      real += Math.hypot(e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]);
      flat += Math.abs((uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) - (uv.getX(c) - uv.getX(a)) * (uv.getY(b) - uv.getY(a)));
    }
    assert.ok(flat / real > 0.6 && flat / real < 1.3, `${name}: UV-Fläche ist ${(flat / real).toFixed(2)} mal die echte`);
  }
  // Strähnen mit 224 Dreiecken: lang in U, schmal in V
  const hair = meshes.get("haar")!.geometry, index = Uint32Array.from(hair.index!.array), pieces = piecesOf({ position: hair.attributes.position.array as Float32Array, index }), sizes = new Map<number, number[]>();
  pieces.forEach((p, t) => { (sizes.get(p) ?? sizes.set(p, []).get(p)!).push(t); });
  const strands = [...sizes.values()].filter((list) => list.length === 224), span = (list: number[], k: number) => { const v = list.flatMap((t) => [0, 1, 2].map((c) => hair.attributes.uv.getComponent(index[t * 3 + c], k))); return Math.max(...v) - Math.min(...v); };
  assert.ok(strands.length >= 10);
  for (const s of strands) assert.ok(span(s, 0) > 4 * span(s, 1), `Strähne ${span(s, 0).toFixed(3)} × ${span(s, 1).toFixed(3)} m`);
});

test("FA-E-35: Rollen: Regel je Materialname und Angaben, Leuchtfarben und das Material der Person bleiben getrennte Netze", async () => {
  const look = (name: string, m: object) => { const { material, dark, color } = roleOf(name, { color: "#ffffff", ...m }); return [material, dark, color]; };
  assert.deepEqual(look("iris", { light: 1 }), ["figur-gesicht", "", undefined]);
  assert.deepEqual(look("handschuh", { game: "figur" }), ["figur-leder", "figur", undefined]);
  assert.deepEqual(look("eisen", { metal: 0.85, game: "figur-hell" }), ["figur-glanz", "figur-hell", undefined]);
  assert.deepEqual(look("garn", { game: "leuchten", leucht: "#ffb48a" }), ["figur-stoff", "leuchten-figur", "#ffb48a"]);
  assert.deepEqual(look("glas", { game: "glas", alpha: 0.3, klar: 1 }), ["glas", "glas", undefined]);
  assert.deepEqual(look("rauch", { game: "leuchten", leucht: "#c9a6ff", alpha: 0.6 }), ["figur-schleier", "leuchten-figur", "#c9a6ff"]);
  const lit = (leucht: string, glow?: number) => roleOf("x", { color: "#ffffff", game: "leuchten", leucht, glow }), nets = netsOf(new Map([["a", lit("#ff0000")], ["b", lit("#00ff00")], ["c", lit("#ff0000")], ["d", lit("#ff0000", 0.5)]]));
  assert.deepEqual(nets.map((n) => n.parts), [["a", "c"], ["b"], ["d"]]);
  const stranger = read("unbekannte-person");
  assert.deepEqual((await planFigure(stranger.delivery, stranger.changes)).nets.find((n) => n.name === "material")?.parts, ["material"]);
});

test("FA-E-35: Fehlercodes: fehlende Rolle, fehlendes Gelenk, Anpassung ins Leere, vertauschte Quelle", async () => {
  const { delivery } = read("unbekannte-person"), { haar, ...rest } = delivery.materials, plan = (d: Partial<Delivery>, c = NONE) => planFigure({ ...delivery, ...d }, c);
  await assert.rejects(plan({ materials: { ...rest, haare: haar } }), /figure\.role-unknown/);
  await assert.rejects(plan({ materials: rest }), /figure\.role-unknown: Material „haar“/);
  await assert.rejects(plan({ glb: edited(delivery.glb, (json) => { json.nodes.find((n) => n.name === "hand_l")!.name = "hand_x"; }) }), /figure\.skin-mismatch: es fehlen die Gelenke hand_l/);
  await assert.rejects(plan({}, { schemaVersion: 1, parts: { mantle: { why: "Tippfehler" } } }), /figure\.override-unused: .*mantle/);
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), url = pathToFileURL(`${copy}/`);
  try {
    fs.cpSync(folder("unbekannte-person"), copy, { recursive: true });
    assert.equal(readAdopted("unbekannte-person", url).delivery.id, "unbekannte-person");
    fs.appendFileSync(path.join(copy, "quelle/figur.json"), " ");
    assert.throws(() => readAdopted("unbekannte-person", url), /figure\.source-changed: .*figur\.json/);
    fs.rmSync(path.join(copy, "quelle/steckbrief.json"));
    assert.throws(() => readAdopted("unbekannte-person", url), /figure\.source-missing: .*steckbrief\.json/);
    fs.writeFileSync(path.join(copy, CHANGES_FILE), "{}");
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
});

test("FA-E-35: Jedes Gelenk, das der Import verlangt, steht im Vertrag", () => {
  const text = fs.readFileSync(new URL("../../../docs/vertrag/figur.md", import.meta.url), "utf8"), named = (name: string) => text.includes(`\`${name}\``) || text.includes(`\`${name.replace(/[lr]$/, "")}\``);
  assert.deepEqual(NEEDED.filter((name) => !named(name)), []);
});

test("FA-E-35: Strähne, die waagerecht um den Kopf läuft: U misst ihre Länge, V nur ihre Dicke", () => {
  const RINGS = 12, SIDES = 8, bend = 0.1, thick = 0.008, position: number[] = [], index: number[] = [];
  for (let r = 0; r <= RINGS; r++) for (let s = 0; s < SIDES; s++) {
    const turn = (r / RINGS) * (Math.PI / 2), a = (s / SIDES) * 2 * Math.PI, out = bend + Math.cos(a) * thick;
    position.push(Math.cos(turn) * out, 1.5 + Math.sin(a) * thick * 0.5, Math.sin(turn) * out);
    if (r < RINGS) { const [i, j] = [r * SIDES + s, r * SIDES + ((s + 1) % SIDES)]; index.push(i, i + SIDES, j, j, i + SIDES, j + SIDES); }
  }
  const count = position.length / 3, part = { name: "haar", position: Float32Array.from(position), normal: Float32Array.from(position), uv: new Float32Array(count * 2), color: new Float32Array(count * 3), joint: new Uint16Array(count * 4), weight: new Float32Array(count * 4), index: Uint32Array.from(index) };
  const span = (uv: Float32Array, k: number) => { const v = [...uv].filter((_, i) => i % 2 === k); return Math.max(...v) - Math.min(...v); }, hair = withUv(part, "hair"), length = bend * (Math.PI / 2);
  assert.ok(Math.abs(span(hair.uv, 0) - length) < length * 0.15, `U ${span(hair.uv, 0).toFixed(3)} statt ${length.toFixed(3)} m`);
  assert.ok(span(hair.uv, 1) < 4 * thick, `V ${span(hair.uv, 1).toFixed(3)} m`);
  assert.equal(hair.index.length, index.length);
  // Gegenprobe: Mit den Ebenen für Stoff läuft V über die ganze Strähne
  assert.ok(span(withUv(part, "cloth").uv, 1) > 8 * thick);
});

test("FA-E-35: Eine Erweiterung ergänzt, was geliefert wurde, und darf nichts davon weglassen", async () => {
  const { delivery, changes } = readAdopted("domus-lignum-hausmeister", new URL("../../domus-lignum-hausmeister/", import.meta.url));
  await assert.rejects(planFigure(delivery, changes, (source) => ({ source: { ...source, clips: source.clips.slice(1), parts: new Map([...source.parts].filter(([name]) => name !== "reisig")) } })), /figure\.extend-lost: .*Teil reisig, Clip idle/);
  const plan = (change: (source: Source) => Partial<Extension>) => planFigure(delivery, changes, (source) => ({ source, ...change(source) }));
  /** Tauscht einen Clip gegen eine Kopie mit einer Änderung */
  const recut = (source: Source, name: string, change: (clip: Source["clips"][number]) => void): Source => ({ ...source, clips: source.clips.map((c) => { if (c.name !== name) return c; const next = c.clone(); next.userData = c.userData; change(next); return next; }) });
  const bent = (clip: Source["clips"][number]) => { clip.tracks.find((t) => t.name === "head.quaternion")!.values[0]! += 0.01; };
  await assert.rejects(plan((s) => ({ source: recut(s, "talk", bent) })), /figure\.extend-lost: .*tauscht Spur head\.quaternion in Clip talk, das/);
  await assert.rejects(plan((s) => ({ source: recut(s, "walk", (c) => { c.userData = { stride: 2 }; }) })), /figure\.extend-lost: .*Länge oder extras von Clip walk/);
  await assert.rejects(plan((s) => ({ source: { ...s, clips: [...s.clips, s.clips.find((c) => c.name === "talk")!] } })), /figure\.extend-lost: .*Clip talk \(doppelt\)/);
  await assert.rejects(plan(() => ({ materials: { reisig: { color: "#ffffff" } } })), /figure\.extend-lost: .*Angaben zu reisig/);
  assert.equal((await plan((s) => ({ source: recut(s, "talk", bent), moves: ["head.quaternion"] }))).source.clips.length, (await planFigure(delivery, changes)).source.clips.length);
});

/** Normale und feine Fassung derselben Lieferung, wie der Bau sie plant */
async function versions(id: string, change?: (json: TestGlb) => void, turned = false) {
  const { delivery, changes } = read(id), extend = id === "domus-lignum-hausmeister" ? withMop : undefined, normal = await planFigure({ ...delivery, fine: finer(delivery.glb, { turned, ...(change ? { change } : {}) }) }, changes, extend);
  return { normal, fine: () => planFine(normal, extend) };
}
const PERSON = "unbekannte-person";

for (const id of [PERSON, "domus-lignum-hausmeister"]) test(`FA-DEV-29: ${id}: die feine Fassung hat mehr Dreiecke und die Bewegungen der normalen, auch wenn ihre GLB keine hat und alles anders ordnet`, async () => {
  const { normal, fine } = await versions(id, (json) => {
    delete json.animations;
    json.meshes.reverse(); for (const node of json.nodes as { mesh?: number }[]) if (node.mesh !== undefined) node.mesh = json.meshes.length - 1 - node.mesh;
  }), planned = await fine();
  assert.deepEqual(planned.source.clips, normal.source.clips);
  assert.deepEqual([planned.gait, planned.lifts, planned.nets.map((n) => n.name)], [normal.gait, normal.lifts, normal.nets.map((n) => n.name)]);
  const [def, other] = [defineFigure(normal), defineFigure(planned)], [a, b] = [await loadFigure((await buildAsset(def)).glb), await loadFigure((await buildAsset(other)).glb)];
  assert.deepEqual([def.id, other.id], [id, `${id}-fein`]);
  assert.ok(trianglesOf(b) > 1.8 * trianglesOf(a), `${trianglesOf(b)} statt ${trianglesOf(a)}`);
  assert.deepEqual(pairErrors(a, b), []);
});

test("FA-DEV-29: Andere Reihenfolge der Gelenke stört nicht, jeder Punkt folgt weiter seinem Gelenk", async () => {
  const { normal, fine } = await versions(PERSON, undefined, true), planned = await fine();
  assert.notEqual((await readFigure(normal.delivery.fine!)).bones[0]!.name, normal.source.bones[0]!.name);
  assert.deepEqual(planned.source.bones.map((b) => b.name), normal.source.bones.map((b) => b.name));
  // Die geteilten Dreiecke bringen Punkte am Ende dazu, die ersten sind die der normalen
  for (const [name, { joint }] of normal.source.parts) assert.deepEqual(planned.source.parts.get(name)!.joint.subarray(0, joint.length), joint, name);
});

test("FA-DEV-29: Was sich nicht verbinden lässt, meldet schon der Import: Gelenk, Ruhelage, Material, Skelett ohne Bindehaltung", async () => {
  const node = (json: TestGlb, name: string) => json.nodes.find((n) => n.name === name)!, says = async (change: (json: TestGlb) => void, text: RegExp) => assert.rejects((await versions(PERSON, change)).fine(), text);
  await says((json) => { node(json, "jaw").name = "kiefer"; }, /^Error: figure\.fine-mismatch: feine Fassung: Gelenk jaw fehlt; Gelenk kiefer gibt es nur hier$/);
  await says((json) => { json.materials.find((m) => m.name === "haar")!.name = "haare"; }, /^Error: figure\.fine-mismatch: feine Fassung: Material haar fehlt; Material haare gibt es nur hier$/);
  await says((json) => { const at = json.nodes.indexOf(node(json, "jaw")), head = node(json, "head"); head.children = head.children!.filter((c) => c !== at); (node(json, "neck").children ??= []).push(at); }, /feine Fassung: Gelenk jaw hängt an „neck“ statt an „head“/);
  await says((json) => { node(json, "jaw").translation![1]! += 0.0002; }, /^Error: figure\.fine-mismatch: feine Fassung: Gelenk jaw liegt in Ruhe 0\.2 mm daneben$/);
  await says((json) => { for (const n of json.nodes) if (/^middle/.test(n.name)) n.name = `x${n.name}`; }, /; und \d+ weitere$/);
  // Innerhalb der Toleranz, aber nicht mehr die Bindehaltung: Das ist ein Fehler der Fassung selbst
  await says((json) => { for (const n of json.nodes) if (n.name === "neck" || n.name === "head" || n.name === "chest") n.translation![0]! += 0.00009; }, /^Error: figure\.skin-mismatch: feine Fassung: Gelenk \S+ steht in Ruhe nicht in der Bindehaltung$/);
});

test("FA-DEV-29: Die Endung -fein ist vergeben, und die feine Datei muss zu ihrer Summe passen", async () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), url = pathToFileURL(`${copy}/`), origin = path.join(copy, "quelle/HERKUNFT.md"), glb = path.join(copy, "quelle", fineFile(PERSON));
  try {
    fs.cpSync(folder(PERSON), copy, { recursive: true });
    assert.throws(() => readAdopted(PERSON, url, "fein"), /figure\.source-missing: .*unbekannte-person-fein\.glb/);
    const bytes = finer(read(PERSON).delivery.glb);
    fs.writeFileSync(glb, bytes);
    assert.throws(() => readAdopted(PERSON, url, "fein"), /figure\.source-changed: .*unbekannte-person-fein\.glb/);
    fs.appendFileSync(origin, `| \`${fineFile(PERSON)}\` | \`${sha256(bytes)}\` |\n`);
    assert.ok(readAdopted(PERSON, url, "fein").delivery.fine);
    assert.equal(readAdopted(PERSON, url).delivery.fine, undefined);
    const files = Object.fromEntries(fs.readdirSync(path.join(copy, "quelle")).map((n) => [n.replace(PERSON, "person-fein"), fs.readFileSync(path.join(copy, "quelle", n))]));
    assert.throws(() => readDelivery("person-fein", files), /figure\.source-invalid: „person-fein“ geht nicht als id\. Die Endung „-fein“ gehört der feinen Fassung einer Figur/);
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
});
