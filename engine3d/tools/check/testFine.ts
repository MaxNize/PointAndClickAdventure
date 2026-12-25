// Nur für Tests: macht aus der GLB einer Lieferung eine feine Fassung, damit dafür keine zweite Datei im Repo liegt.
type Accessor = { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string };
type View = { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number };
export type TestGlb = {
  nodes: { name: string; children?: number[]; translation?: number[] }[]; materials: { name: string }[]; animations?: { name: string }[]; skins: { joints: number[]; inverseBindMatrices: number }[];
  accessors: Accessor[]; bufferViews: View[]; buffers: { byteLength: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[];
};
type Kind = { size: number; read: (d: DataView, at: number) => number; write: (d: DataView, at: number, value: number) => void };
const FLOAT = 5126, UINT = 5125, KINDS: Readonly<Record<number, Kind>> = {
  5120: { size: 1, read: (d, at) => d.getInt8(at), write: (d, at, v) => d.setInt8(at, Math.round(v)) },
  5121: { size: 1, read: (d, at) => d.getUint8(at), write: (d, at, v) => d.setUint8(at, Math.round(v)) },
  5123: { size: 2, read: (d, at) => d.getUint16(at, true), write: (d, at, v) => d.setUint16(at, Math.round(v), true) },
  [UINT]: { size: 4, read: (d, at) => d.getUint32(at, true), write: (d, at, v) => d.setUint32(at, v, true) },
  [FLOAT]: { size: 4, read: (d, at) => d.getFloat32(at, true), write: (d, at, v) => d.setFloat32(at, v, true) },
};
const WIDTH: Readonly<Record<string, number>> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Zahlen eines Accessors, `width` je Eintrag */
type Values = { width: number; list: number[] };
type File = { json: TestGlb; read: (id: number) => Values; /** Neuer Accessor derselben Art wie `like` */ add: (like: Omit<Accessor, "bufferView" | "count">, values: Values) => number; close: () => Buffer };

function open(glb: Uint8Array): File {
  const old = Buffer.from(glb), head = old.readUInt32LE(12), json = JSON.parse(old.subarray(20, 20 + head).toString()) as TestGlb, bin = old.subarray(28 + head), data = new DataView(bin.buffer, bin.byteOffset, bin.length), given = [...json.accessors], chunks = [bin];
  let length = bin.length;
  return {
    json,
    read(id) {
      const { bufferView, byteOffset = 0, componentType, count, type } = given[id]!, view = json.bufferViews[bufferView]!, { size, read } = KINDS[componentType]!, width = WIDTH[type]!, stride = view.byteStride ?? width * size, from = (view.byteOffset ?? 0) + byteOffset;
      return { width, list: Array.from({ length: count * width }, (_, i) => read(data, from + Math.floor(i / width) * stride + (i % width) * size)) };
    },
    add(like, { width, list }) {
      const { size, write } = KINDS[like.componentType]!, stride = Math.ceil((width * size) / 4) * 4, chunk = Buffer.alloc(width === 1 ? Math.ceil((list.length * size) / 4) * 4 : (list.length / width) * stride), out = new DataView(chunk.buffer, chunk.byteOffset, chunk.length);
      list.forEach((v, i) => write(out, width === 1 ? i * size : Math.floor(i / width) * stride + (i % width) * size, v));
      json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: chunk.length, ...(width === 1 || width === 16 ? {} : { byteStride: stride }) });
      chunks.push(chunk); length += chunk.length;
      return json.accessors.push({ ...like, bufferView: json.bufferViews.length - 1, byteOffset: 0, count: list.length / width }) - 1;
    },
    close() {
      json.buffers[0]!.byteLength = length;
      const plain = Buffer.from(JSON.stringify(json)), text = Buffer.concat([plain, Buffer.alloc((4 - (plain.length % 4)) % 4, " ")]), top = Buffer.from(old.subarray(0, 20)), rest = Buffer.alloc(8);
      top.writeUInt32LE(28 + text.length + length, 8); top.writeUInt32LE(text.length, 12); rest.writeUInt32LE(length, 0); rest.write("BIN\0", 4, "latin1");
      return Buffer.concat([top, text, rest, ...chunks]);
    },
  };
}

/** Punkte dazu, je geteiltem Dreieck einer in seiner Mitte. Gelenke und Gewichte kommen von einer Ecke, mitteln lassen sie sich nicht. */
function withMiddles(name: string, { width, list }: Values, split: readonly (readonly number[])[]): Values {
  const copied = /^(JOINTS|WEIGHTS)/.test(name);
  return { width, list: [...list, ...split.flatMap((corners) => Array.from({ length: width }, (_, k) => { const [a = 0, b = 0, c = 0] = corners.map((v) => list[v * width + k]!); return copied ? a : (a + b + c) / 3; }))] };
}

/** Zählt die Gelenke andersherum auf: Liste, Bindung und die Nummern an den Punkten */
function turnJoints({ json, read, add }: File): (name: string, values: Values) => Values {
  const skin = json.skins[0]!, { list } = read(skin.inverseBindMatrices), count = skin.joints.length;
  skin.joints.reverse();
  skin.inverseBindMatrices = add(json.accessors[skin.inverseBindMatrices]!, { width: 16, list: Array.from({ length: count }, (_, i) => list.slice((count - 1 - i) * 16, (count - i) * 16)).flat() });
  return (name, values) => (name === "JOINTS_0" ? { ...values, list: values.list.map((j) => count - 1 - j) } : values);
}

export type FinerOptions = { every?: number; turned?: boolean; wide?: number; change?: (json: TestGlb) => void };
/**
 * Jedes `every`-te Dreieck bekommt einen Punkt in der Mitte und wird zu dreien, die Form bleibt. `turned`: Die Gelenke stehen in anderer
 * Reihenfolge, wie aus einem anderen Programm. `wide` streckt sie in x. `change` ändert danach den JSON-Teil, etwa Namen.
 */
export function finer(glb: Uint8Array, { every = 2, turned = false, wide = 1, change }: FinerOptions = {}): Buffer {
  const file = open(glb), { json, read, add } = file, given = [...json.accessors], turn = turned ? turnJoints(file) : (_name: string, values: Values) => values;
  const stretch = (name: string, values: Values) => (name === "POSITION" ? { ...values, list: values.list.map((v, i) => (i % 3 ? v : v * wide)) } : values);
  for (const { primitives } of json.meshes) for (const primitive of primitives) {
    const { attributes, indices } = primitive, { list } = read(indices), faces = Array.from({ length: list.length / 3 }, (_, t) => list.slice(t * 3, t * 3 + 3)), split = faces.filter((_, t) => t % every === 0), base = given[attributes.POSITION!]!.count;
    primitive.attributes = Object.fromEntries(Object.entries(attributes).map(([name, id]) => [name, add(given[id]!, stretch(name, turn(name, withMiddles(name, read(id), split))))]));
    primitive.indices = add({ componentType: UINT, type: "SCALAR" }, { width: 1, list: faces.flatMap((face, t) => { const [a = 0, b = 0, c = 0] = face, middle = base + t / every; return t % every ? face : [a, b, middle, b, c, middle, c, a, middle]; }) });
  }
  change?.(json);
  return file.close();
}
