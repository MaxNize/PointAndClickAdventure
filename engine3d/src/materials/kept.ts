// Merkt sich, welche Materialien einem Platz gehören (src/world/seats.ts): Sie bleiben samt Programm stehen, wenn ihr Raum
// geht. Alles andere gehört dem Raum und wird mit ihm freigegeben (src/world/freeRoom.ts).
import type { Material } from "three";

const kept = new WeakSet<Material>();

export function keep<M extends Material>(material: M): M { kept.add(material); return material; }
export const isKept = (material: Material): boolean => kept.has(material);
