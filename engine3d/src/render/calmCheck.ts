// Prüfmodus für calmMeshes.ts (`ruhe=pruefen`): Ein Netz, das ruhen dürfte, rechnet trotzdem. Kommt ein Wert anders heraus als der im
// Puffer, wäre er stehen geblieben. Dann steht der Name des Netzes, seines Materials und des Werts in der Konsole.
import type { Drawn, Inner } from "./calmMeshes.ts";
import type { Binding } from "./calmReads.ts";

const bits = (b: Binding) => (b.buffer ? new Uint32Array(b.buffer.slice().buffer) : undefined);
const own = (groups: readonly { bindings: readonly Binding[] }[]) => groups.flatMap((g) => g.bindings).filter((b) => !b.groupNode.shared);

/** Name des Uniforms an dieser Stelle des Puffers */
function nameAt({ uniforms }: Binding, at: number): string {
  const list = uniforms as unknown as { offset: number; nodeUniform: { name: string; node: { name?: string } } }[], hit = list.filter((u) => u.offset <= at).sort((a, b) => b.offset - a.offset)[0];
  return hit ? hit.nodeUniform.node.name || hit.nodeUniform.name : `Stelle ${at}`;
}

export function checkDrift(bindings: NonNullable<Inner["_bindings"]>, drift: Map<string, number>): { expectSame(drawn: Drawn): void } {
  const plain = bindings.updateForRender.bind(bindings);
  let expected: Drawn | undefined;
  const report = ({ object, material }: Drawn, value: string) => {
    const at = `${object.name || object.parent?.name || object.type} · ${material.name || material.type} · ${value}`, times = drift.get(at) ?? 0;
    drift.set(at, times + 1);
    if (!times) console.error(`render.calm-drift: Ein ruhendes Netz hätte einen alten Wert behalten: ${at}`);
  };
  bindings.updateForRender = (drawn) => {
    if (expected !== drawn) { plain(drawn); return; }
    expected = undefined;
    const all = own(bindings.getForRender(drawn)), before = all.map((b) => ({ data: bits(b), texture: b.texture, generation: b.generation }));
    plain(drawn);
    all.forEach((b, i) => {
      const { data, texture, generation } = before[i]!, now = bits(b);
      if (b.texture !== texture || b.generation !== generation) report(drawn, `Textur ${b.name ?? ""}`);
      now?.forEach((v, at) => { if (v !== data![at]) report(drawn, nameAt(b, at)); });
    });
  };
  return { expectSame(drawn) { expected = drawn; } };
}
