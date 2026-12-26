// Vertragsprüfung einer GLB (docs/vertrag/asset.md). Liest die Datei selbst, ohne three, damit sie auch findet, was ein
// Lader stillschweigend heilt. `checkGlb` gibt Verstöße (`errors`) und Hinweise (`hints`) als Text zurück, am Ende steht
// der Code in Klammern.
import { NO_INSTANCES, readFacets } from "../../src/materials/facets.ts";
import { MATERIAL_NAMES, MATERIAL_PREFIX, SHARD } from "../../src/materials/names.ts";

const PREFIXES = ["part", "hotspot", "pivot", "emit", "light", "anchor", "palette"];
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const HOTSPOT_LIMIT = 200;

export function readGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error("keine GLB-Datei");
  const length = view.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))), at = 20 + length + 8;
  const read = (index) => {
    const a = json.accessors[index], b = json.bufferViews[a.bufferView], Type = ARRAYS[a.componentType], n = SIZE[a.type], tight = n * Type.BYTES_PER_ELEMENT;
    if (b.byteStride && b.byteStride !== tight) throw new Error("verschränkte Attribute werden nicht erwartet");
    const from = bytes.byteOffset + at + (b.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return { data: new Type(bytes.buffer.slice(from, from + a.count * tight)), size: n, count: a.count, normalized: a.normalized === true, type: a.componentType };
  };
  return { json, read };
}

const compose = ({ translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1], matrix }) => matrix ?? [
  (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
  2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
const times = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));
const apply = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/** `owner`: Teil über dem Knoten. Eine Fassung je Farbwelt (`palette:`) gibt es je Teil, jeden anderen Namen je Asset nur einmal. */
function checkName(name, owner, names, say) {
  const at = name.indexOf(":"), own = name.startsWith("palette:") ? `${owner} › ${name}` : name;
  if (names.has(own)) say("asset.node-duplicate", `Knotenname doppelt: ${name}`);
  names.add(own);
  if (at >= 0 && (!PREFIXES.includes(name.slice(0, at)) || !NAME.test(name.slice(at + 1)))) say("asset.node-name", `Knotenname nicht nach Vertrag: ${name}`);
}

/** `budget` wie in `AssetDef`. */
export function checkGlb(bytes, budget) {
  const errors = [], hints = [], say = (code, text) => { const line = `${text} (${code})`; if (!errors.includes(line)) errors.push(line); };
  let glb;
  try { glb = readGlb(bytes); } catch (e) { return { errors: [`GLB nicht lesbar: ${e.message} (asset.unreadable)`], hints, triangles: 0 }; }
  const { json, read } = glb, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], names = new Set();
  let triangles = 0;
  if (json.images?.length || json.textures?.length) say("asset.texture", "Textur in der GLB");
  if (json.cameras?.length) say("asset.camera", "Kamera in der GLB");
  if (json.extensions?.KHR_lights_punctual || json.extensionsUsed?.includes("KHR_lights_punctual")) say("asset.light", "Licht in der GLB");

  const known = new Map();
  /** Geschlossener, konvexer Kristall aus höchstens 16 ebenen Flächen, sonst zeichnete sein Material falsch. */
  const shard = (name, primitive, { data, count }, label) => {
    if (name !== SHARD) return;
    const index = primitive.indices === undefined ? null : read(primitive.indices).data;
    try { readFacets(index?.length ?? count, (i, out) => out.fromArray(data, (index?.[i] ?? i) * 3)); } catch (e) { say("asset.facets", `${label}: ${e.message.replace("asset.facets: ", "")}`); }
  };
  const noShards = (primitive, label) => { if (json.materials?.[primitive.material]?.name === MATERIAL_PREFIX + SHARD) say("asset.facets", `${label}: ${NO_INSTANCES}`); };
  /** Prüft ein Dreiecksnetz einmal und merkt sich, was je Knoten gebraucht wird. */
  const inspect = (primitive, label, hotspot) => {
    if (known.has(primitive)) return known.get(primitive);
    const a = primitive.attributes, material = json.materials?.[primitive.material]?.name ?? "", position = a.POSITION === undefined ? null : read(a.POSITION);
    const name = material.startsWith(MATERIAL_PREFIX) ? material.slice(MATERIAL_PREFIX.length) : null;
    if (primitive.mode !== undefined && primitive.mode !== 4) say("asset.mesh-broken", `${label}: keine Dreiecke`);
    if (!position) { say("asset.attributes", `${label}: POSITION fehlt`); return { position: { data: [], count: 0 }, count: 0 }; }
    if (!position.data.every(Number.isFinite)) say("asset.mesh-broken", `${label}: NaN in POSITION`);
    if (!hotspot) {
      if (!name || !MATERIAL_NAMES.includes(name)) say("asset.material-unknown", `${label}: unbekanntes Material „${material}“`);
      shard(name, primitive, position, label);
      for (const key of ["NORMAL", "TEXCOORD_0", "COLOR_0"]) if (a[key] === undefined) say("asset.attributes", `${label}: ${key} fehlt`);
      if (a.NORMAL !== undefined) {
        const { data } = read(a.NORMAL);
        let wrong = 0;
        for (let i = 0; i < data.length; i += 3) if (!(Math.abs(Math.hypot(data[i], data[i + 1], data[i + 2]) - 1) < 0.01)) wrong++;
        if (wrong) say("asset.attributes", `${label}: ${wrong} Normalen ohne Länge 1`);
      }
      if (a.TEXCOORD_0 !== undefined && !read(a.TEXCOORD_0).data.every(Number.isFinite)) say("asset.mesh-broken", `${label}: NaN in TEXCOORD_0`);
      if (a.COLOR_0 !== undefined) { const c = read(a.COLOR_0); if (c.size !== 4 || c.type !== 5121 || !c.normalized) say("asset.attributes", `${label}: COLOR_0 muss RGBA mit 8 Bit sein`); }
    }
    for (const [key, index] of Object.entries(a)) if (json.accessors[index].count !== position.count) say("asset.mesh-broken", `${label}: ${key} hat andere Punktzahl als POSITION`);
    const index = primitive.indices === undefined ? null : read(primitive.indices).data;
    if (index) {
      let bad = 0;
      for (let i = 0; i < index.length; i += 3) if (index[i] === index[i + 1] || index[i + 1] === index[i + 2] || index[i] === index[i + 2]) bad++;
      if (index.some((v) => v >= position.count)) say("asset.mesh-broken", `${label}: Index zeigt ins Leere`);
      if (bad) say("asset.mesh-broken", `${label}: ${bad} entartete Dreiecke`);
    }
    const result = { position, count: (index ? index.length : position.count) / 3 };
    known.set(primitive, result);
    return result;
  };

  /** Figuren sind mit abgespreizten Armen gebunden. Gemessen wird, wie sie in Ruhe stehen. */
  const worlds = new Map(), place = (index, parent) => { const m = times(parent, compose(json.nodes[index])); worlds.set(index, m); for (const c of json.nodes[index].children ?? []) place(c, m); };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) place(root, compose({}));
  const skinned = (skinIndex, primitive, label) => {
    const skin = json.skins[skinIndex], inverse = read(skin.inverseBindMatrices).data, joints = skin.joints.map((j, k) => times(worlds.get(j), inverse.slice(k * 16, k * 16 + 16))), a = primitive.attributes;
    if (a.JOINTS_1 !== undefined) say("asset.weights", `${label}: mehr als 4 Gewichte je Punkt`);
    if (a.JOINTS_0 === undefined || a.WEIGHTS_0 === undefined) { say("asset.weights", `${label}: Skelettnetz ohne Gewichte`); return null; }
    const index = read(a.JOINTS_0).data, weight = read(a.WEIGHTS_0).data;
    let loose = 0;
    for (let i = 0; i < weight.length; i += 4) if (Math.abs(weight[i] + weight[i + 1] + weight[i + 2] + weight[i + 3] - 1) > 0.001) loose++;
    if (loose) say("asset.weights", `${label}: ${loose} Punkte, deren Gewichte nicht 1 ergeben`);
    return (i, x, y, z) => { const sum = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k]; if (w) apply(joints[index[i * 4 + k]], x, y, z).forEach((v, c) => { sum[c] += v * w; }); } return sum; };
  };

  const visit = (index, parent, owner = "") => {
    const node = json.nodes[index], matrix = times(parent, compose(node)), name = node.name ?? "", label = name || `Knoten ${index}`;
    if (!matrix.every(Number.isFinite)) say("asset.mesh-broken", `${label}: NaN in der Lage`);
    if (name) checkName(name, owner, names, say);
    if (node.camera !== undefined) say("asset.camera", "Kamera in der GLB");
    const hotspot = name.startsWith("hotspot:"), instancing = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    if (hotspot && node.mesh === undefined) say("asset.hotspot-empty", `${name}: Klickkörper ohne Form`);
    if (node.mesh !== undefined) for (const primitive of json.meshes[node.mesh].primitives) {
      const { position, count } = inspect(primitive, label, hotspot);
      if (hotspot) { if (count > HOTSPOT_LIMIT) say("asset.hotspot-heavy", `${name}: ${count} Dreiecke, erlaubt sind ${HOTSPOT_LIMIT}`); continue; }
      const places = [matrix];
      if (instancing) {
        noShards(primitive, label);
        const part = (key) => (instancing[key] === undefined ? null : read(instancing[key]).data), t = part("TRANSLATION"), r = part("ROTATION"), s = part("SCALE");
        places.length = 0;
        for (let i = 0; i < json.accessors[Object.values(instancing)[0]].count; i++) places.push(times(matrix, compose({ translation: t?.slice(i * 3, i * 3 + 3), rotation: r?.slice(i * 4, i * 4 + 4), scale: s?.slice(i * 3, i * 3 + 3) })));
      }
      triangles += count * places.length;
      const bend = node.skin === undefined ? null : skinned(node.skin, primitive, label);
      for (const m of places) for (let i = 0; i < position.count; i++) (bend ? bend(i, position.data[i * 3], position.data[i * 3 + 1], position.data[i * 3 + 2]) : apply(m, position.data[i * 3], position.data[i * 3 + 1], position.data[i * 3 + 2])).forEach((v, k) => { min[k] = Math.min(min[k], v); max[k] = Math.max(max[k], v); });
    }
    for (const child of node.children ?? []) visit(child, matrix, /^(part|pivot):/.test(name) ? name : owner);
  };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, compose({}));

  for (const clip of json.animations ?? []) {
    if (!clip.channels.length) say("asset.clip-broken", `Clip ${clip.name}: keine Spur`);
    for (const { target } of clip.channels) { const name = json.nodes[target.node]?.name ?? ""; if (!name || name.includes(":")) say("asset.clip-target", `Clip ${clip.name}: Spur auf „${name}“, erlaubt sind nur Knoten ohne Präfix`); }
    for (const s of clip.samplers) if (![s.input, s.output].every((i) => read(i).data.every(Number.isFinite))) say("asset.clip-broken", `Clip ${clip.name}: NaN`);
  }
  if (!triangles) say("asset.empty", "keine sichtbare Fläche");
  const size = max.map((v, i) => v - min[i]);
  if (budget) {
    // Nur ein Hinweis: Ob ein Raum zu teuer ist, entscheidet die gemessene Leistung (docs/vertrag/leistung.md).
    if (triangles > budget.triangles) hints.push(`${triangles} Dreiecke, Budget ist ${budget.triangles} (asset.heavy)`);
    const tolerance = budget.tolerance ?? 0.05;
    size.forEach((v, i) => { if (!(Math.abs(v - budget.size[i]) <= tolerance)) say("asset.size", `Maß ${"xyz"[i]} ist ${v.toFixed(3)} m, Soll ${budget.size[i]} ± ${tolerance}`); });
  }
  return { errors, hints, triangles, size };
}
