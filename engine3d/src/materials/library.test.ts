import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Mesh, MeshBasicNodeMaterial, type Node, type NodeMaterial } from "three/webgpu";
import { bevelBox } from "../../assets-src/kit/geom.ts";
import { paintColor } from "../../assets-src/kit/paint.ts";
import { PASSES } from "../../tools/licht/albedo.ts";
import { createLibrary } from "./library.ts";
import { liquidState, readLiquid } from "./liquidState.ts";
import { FIGURE_COLORS, GLOW_COLORS, MATERIAL_NAMES, type MaterialName } from "./names.ts";
import type { RoomMaterial } from "./roomMaterial.ts";

/** Verschiedene Texturgriffe in allen Eingängen eines Materials. Derselbe Knoten zählt einmal, so übersetzt ihn auch three. */
function fetches(material: NodeMaterial): number {
  const seen = new Set<Node>(), found = new Set<Node>();
  const visit = (node: Node) => {
    if (seen.has(node)) return;
    seen.add(node);
    if ((node as { isTextureNode?: boolean }).isTextureNode) found.add(node);
    for (const child of node.getChildren()) visit(child as Node);
  };
  for (const value of Object.values(material)) if ((value as Node | null)?.isNode) visit(value as Node);
  return found.size;
}

/** Griffe, die in einer Verzweigung stehen, also nur dort kosten, wo das Korn zu sehen ist. */
function optional(material: NodeMaterial): number {
  const seen = new Set<Node>(), found = new Set<Node>();
  const visit = (node: Node) => {
    if (seen.has(node)) return;
    seen.add(node);
    const inside = (node as { ifNode?: Node & { isTextureNode?: boolean } }).ifNode;
    if (inside?.isTextureNode) found.add(inside);
    for (const child of node.getChildren()) visit(child as Node);
  };
  for (const value of Object.values(material)) if ((value as Node | null)?.isNode) visit(value as Node);
  return found.size;
}

const nodesIn = (root: Node, seen = new Set<Node>()): Node[] => { if (!seen.has(root)) { seen.add(root); for (const child of root.getChildren()) nodesIn(child as Node, seen); } return [...seen]; };
/** Bedingungen vor den Griffen aus `optional` */
const gates = (material: NodeMaterial): Node[] => nodesIn(material.colorNode as Node).flatMap((node) => { const { ifNode, condNode } = node as { ifNode?: Node & { isTextureNode?: boolean }; condNode?: Node }; return ifNode?.isTextureNode && condNode ? [condNode] : []; });

test("FA-E-32: jedes Material greift höchstens zweimal ins Rauschen, auf großen Flächen das zweite Mal nur bei sichtbarem Korn", () => {
  const library = createLibrary();
  const counts = Object.fromEntries(MATERIAL_NAMES.map((name) => [name, fetches(library.get(name))]));
  for (const [name, count] of Object.entries(counts)) assert.ok(count <= 2, `${name}: ${count} Griffe`);
  // Gegenprobe, dass die Zählung etwas sieht
  assert.equal(counts.ziegel, 2);
  for (const name of ["putz", "fliese", "stein", "samt", "dielen", "holz", "holz-dunkel"] as const) { assert.equal(counts[name], 2, name); assert.equal(optional(library.get(name)), 1, name); }
  assert.equal(optional(library.get("ziegel")), 0);
});

test("FA-E-32: Vita: farbig und dunkel teilen sich einen Griff ins Rauschen, nur diese Materialien antworten ruhiger auf das Licht", () => {
  const library = createLibrary(), type = (name: (typeof MATERIAL_NAMES)[number]) => library.get(name).type;
  for (const name of FIGURE_COLORS) { assert.equal(fetches(library.get(name)), 1, name); assert.equal(type(name), "FigureMaterial"); }
  for (const name of ["figur", "figur-hell", "messing"] as const) assert.equal(type(name), "RoomMaterial");
});

test("FA-E-32: bild: Farbe steht als sRGB-Byte in der Vertexfarbe, A ist die Verdeckung, die Bildkette findet sie im Ziel occlusion", () => {
  const g = paintColor(bevelBox(1, 1, 1, { bevel: 0 }), "#e0a84f", { occlusion: 0 });
  assert.deepEqual([...g.attributes.color.array.slice(0, 4)], [0xe0, 0xa8, 0x4f, 0]);
  assert.throws(() => paintColor(g, "gold"), /keine Farbe/);
  const material = createLibrary().get("bild") as NodeMaterial & { isMeshBasicNodeMaterial?: boolean };
  assert.equal(material.isMeshBasicNodeMaterial, true);
  assert.equal(material.mrtNode?.has("occlusion"), true);
  assert.equal(fetches(material), 0);
});

test("FA-E-32: bild-fels: gemalt wie bild, ohne Raumlicht und Schatten, das Korn blendet nach Bildpunktgröße aus, bild selbst bleibt ohne Griff", () => {
  const library = createLibrary(), material = library.get("bild-fels") as NodeMaterial & { isMeshBasicNodeMaterial?: boolean };
  assert.equal(material.isMeshBasicNodeMaterial, true);
  assert.equal(material.mrtNode?.has("occlusion"), true);
  assert.equal(fetches(material), 2);
  // Das Korn wird nur gelesen, wo es größer ist als ein Bildpunkt. Ohne diese Schwelle flimmerte es bei jeder Fahrt.
  assert.equal(gates(material).length, 1);
  assert.ok(gates(material).every((gate) => nodesIn(gate).some((node) => /^(fwidth|dFdx|dFdy)$/.test((node as unknown as { method?: string }).method ?? ""))));
  assert.equal(fetches(library.get("bild")), 0);
  const mesh = new Mesh(undefined, new MeshBasicNodeMaterial({ name: "mat:bild-fels" }));
  library.apply(mesh);
  assert.deepEqual([mesh.material, mesh.castShadow, mesh.receiveShadow], [material, false, false]);
  assert.throws(() => library.changing("bild-fels"), /change\.stays/);
});

test("FA-E-32: Flüssigkeit: ein Griff ins Rauschen, ein Material je Farbe und Form, `leuchten-*` bleibt davon unberührt", () => {
  const library = createLibrary(), round = library.liquid("leuchten-gruen", "kugel"), cut = library.liquid("leuchten-gruen", "schnitt");
  assert.equal(fetches(round), 1);
  assert.equal(fetches(cut), 1);
  assert.equal(library.liquid("leuchten-gruen", "kugel"), round);
  assert.notEqual(library.liquid("leuchten-orange", "kugel"), round);
  assert.notEqual(library.get("leuchten-gruen"), round);
  // Nur `schnitt` lässt Bildpunkte weg. Bei Vita kostete das den frühen Tiefentest.
  assert.equal(round.maskNode, null);
  assert.ok(cut.maskNode);
});

test("FA-E-32: Flüssigkeit: `apply` gibt vorgemerkten Netzen ihr Material, andere mit derselben Farbe bleiben, nur Leuchtendes geht", () => {
  const library = createLibrary(), put = (name: string, liquid?: string) => { const mesh = new Mesh(undefined, new MeshBasicNodeMaterial({ name: `mat:${name}` })); if (liquid) mesh.userData.liquid = liquid; library.apply(mesh); return mesh.material as unknown; };
  assert.equal(put("leuchten-gruen", "kugel"), library.liquid("leuchten-gruen", "kugel"));
  assert.equal(put("leuchten-gruen"), library.get("leuchten-gruen"));
  assert.throws(() => put("messing", "kugel"), /liquid\.not-glowing/);
});

test("FA-E-32: Flüssigkeit: Eine Kopie des Netzes und ein Netz ohne Eintrag sind voll und ungemischt, der Zustand steht nicht in userData", () => {
  const mesh = new Mesh(), state = liquidState(mesh);
  state.mix = 0.5; state.level.set(0, 1, 0, 0.1);
  assert.equal(readLiquid(mesh), state);
  assert.equal(liquidState(mesh), state);
  assert.deepEqual(mesh.userData, {});
  for (const other of [mesh.clone(), new Mesh(), null]) { const read = readLiquid(other); assert.equal(read.mix, 0); assert.ok(read.level.w > 100); }
});

test("FA-E-32: leuchten-figur nimmt seine Farbe vom Netz: ein Material für alle Figuren, ohne Angabe Gold", () => {
  type Update = { updateType: string; update(frame: unknown): void; value: unknown };
  const colors: Update[] = [], seen = new Set<Node>(), library = createLibrary(), material = library.get("leuchten-figur");
  const visit = (node: Node) => { if (seen.has(node)) return; seen.add(node); if ((node as unknown as Update).updateType === "object" && (node as unknown as { value?: { isColor?: boolean } }).value?.isColor) colors.push(node as unknown as Update); for (const child of node.getChildren()) visit(child as Node); };
  visit((material as unknown as { emissiveNode: Node }).emissiveNode);
  assert.equal(colors.length, 1);
  const shown = (userData: object) => { colors[0]!.update({ object: { userData } }); return (colors[0]!.value as { getHexString(): string }).getHexString(); };
  assert.deepEqual([shown({ color: "#ffb48a" }), shown({}), shown({ color: "#8fd0d0" })], ["ffb48a", "ffcf6b", "8fd0d0"]);
});

test("FA-E-31: Die Farbe von Leuchtendem ist ein Wert und keine Zahl im Shader, sonst bräuchte jede ein eigenes Programm", () => {
  const library = createLibrary(), kinds = (name: string, color: number) => nodesIn((library.get(`leuchten-${name}` as MaterialName) as RoomMaterial).emissiveNode as Node)
    .filter((node) => { const { value } = node as unknown as { value?: Color }; return value?.isColor === true && value.equals(new Color(color)); }).map(({ type }) => type);
  for (const [name, color] of Object.entries(GLOW_COLORS)) assert.ok(kinds(name, color).includes("UniformNode"), name);
});

test("FA-E-32: Liegender Schnee fängt Schatten und wirft keinen, alle anderen Materialien ohne Schatten fangen auch keinen", () => {
  const library = createLibrary(), shadows = (name: string) => { const mesh = new Mesh(undefined, new MeshBasicNodeMaterial({ name: `mat:${name}` })); library.apply(mesh); return [mesh.castShadow, mesh.receiveShadow]; };
  assert.deepEqual(shadows("wasser-schnee"), [false, true]);
  assert.deepEqual([shadows("wasser"), shadows("glas-alt"), shadows("bild")], [[false, false], [false, false], [false, false]]);
  assert.deepEqual([shadows("stein"), shadows("figur-gesicht")], [[true, true], [true, false]]);
});

test("FA-E-32: Liegender Schnee ist deckend und matt, leuchtet nicht von selbst und kommt ohne gemessene Farbe durchs Backen", () => {
  const { transparent, opacityNode, emissiveNode } = createLibrary().get("wasser-schnee") as RoomMaterial;
  assert.deepEqual([transparent, opacityNode, emissiveNode], [false, null, null]);
  assert.match("wasser-schnee", PASSES);
});
