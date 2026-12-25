// Verändert eine GLB für Tests: eine Regel, ein Fehler. Nur der JSON-Teil ändert sich, die Zahlen dahinter bleiben, wie sie sind.

type Node = { name?: string; children?: number[]; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] };
export type GlbJson = {
  nodes: Node[]; scene?: number; scenes: { nodes: number[] }[]; materials: { name: string }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
  accessors: { componentType: number; count: number; type: string; bufferView?: number; max?: number[] }[];
  animations: { name: string; extras?: Record<string, unknown>; samplers: { input: number; output: number }[]; channels: { sampler: number; target: { node: number; path: string } }[] }[];
};

export function edited(glb: Uint8Array, change: (json: GlbJson) => void): Uint8Array {
  const bytes = Buffer.from(glb), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString()) as GlbJson;
  change(json);
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]), out = Buffer.concat([bytes.subarray(0, 20), head, bytes.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8); out.writeUInt32LE(head.length, 12);
  return out;
}

/** Mehr Dreiecke, die man nicht sieht: Alle drei Ecken sind derselbe Punkt. Ein Zahlenfeld ohne Daten ist nach glTF voller Nullen. */
export const padded = (glb: Uint8Array, triangles: number, name = "mehr") => edited(glb, (json) => {
  const { attributes, material = 0 } = json.meshes[0]!.primitives[0]!;
  json.accessors.push({ componentType: 5125, count: triangles * 3, type: "SCALAR" });
  json.meshes.push({ primitives: [{ attributes: { POSITION: attributes.POSITION!, NORMAL: attributes.NORMAL! }, indices: json.accessors.length - 1, material }] });
  json.nodes.push({ name, mesh: json.meshes.length - 1 });
  json.scenes[json.scene ?? 0]!.nodes.push(json.nodes.length - 1);
});

/** Mehr Dreiecke in einem vorhandenen Netz, Name des Knotens. Seine Fläche ist danach weg, seine Punkte bleiben. */
export const denser = (glb: Uint8Array, name: string, triangles: number) => edited(glb, (json) => {
  const node = json.nodes.find((n) => n.name === name && n.mesh !== undefined);
  if (!node) throw new Error(`Kein Netz „${name}“`);
  json.accessors.push({ componentType: 5125, count: triangles * 3, type: "SCALAR" });
  json.meshes[node.mesh!]!.primitives[0]!.indices = json.accessors.length - 1;
});
