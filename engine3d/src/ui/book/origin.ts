// Woher das Buch kommt und wohin es zurückgeht: Hält im Raum gerade jemand dasselbe Buch in den Händen, steigt es von dort auf und
// das im Raum ist so lange weg. Sonst kommt es von unten ins Bild, wie aus der Tasche.
import { MathUtils, Matrix4, Mesh, Quaternion, Vector3, type Object3D, type PerspectiveCamera, type Scene } from "three/webgpu";
import { FACING } from "./view.ts";

export const BOOK_ASSET = "rezeptbuch";
const POCKET = new Matrix4().compose(new Vector3(-0.05, -0.33, -0.8), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.16).multiply(FACING), new Vector3(1, 1, 1));
const seen = (o: Object3D | null): boolean => !o || (o.visible && seen(o.parent));

function inRoom(scene: Scene): Object3D | undefined {
  let found: Object3D | undefined;
  scene.traverseVisible((o) => { if (!found && o.userData.asset === BOOK_ASSET && seen(o)) found = o; });
  return found;
}
export type Origin = { /** Lage aus Sicht der Kamera des Buchs, in jedem Bild neu: Die Hände bewegen sich weiter, während es aufsteigt. */ at(): Matrix4; show(): void; hide(): void };

export function originOf(scene: Scene, from: PerspectiveCamera, to: PerspectiveCamera): Origin {
  const book = inRoom(scene), layers = new Map<Object3D, number>(), place = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
  const at = () => {
    if (!book) return POCKET;
    book.updateWorldMatrix(true, false);
    place.multiplyMatrices(from.matrixWorldInverse, book.matrixWorld).decompose(p, q, s);
    // Beide Kameras sehen verschieden weit. Weiter weg gestellt erscheint es genauso groß und an derselben Stelle.
    p.z *= Math.tan(MathUtils.degToRad(from.getEffectiveFOV() / 2)) / Math.tan(MathUtils.degToRad(to.getEffectiveFOV() / 2));
    return p.z < -0.2 ? place.compose(p, q, s) : POCKET;
  };
  return {
    at,
    // Über die Ebenen und nicht über `visible`: Das setzt die Übergabe in jedem Bild neu.
    hide() { book?.traverse((o) => { if (o instanceof Mesh && !layers.has(o)) { layers.set(o, o.layers.mask); o.layers.mask = 0; } }); },
    show() { for (const [o, mask] of layers) o.layers.mask = mask; layers.clear(); },
  };
}
