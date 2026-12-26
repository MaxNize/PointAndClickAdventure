// Was auf den losen Blättern steht und wie sie umblättern. Das oberste Blatt rechts zeigt seine Vorderseite, das oberste links seine
// Rückseite. Beim Blättern wechselt eines die Seite, darunter liegt schon das nächste.
import { restOn, type Body, type Leaf } from "./body.ts";
import { curlAt, TURN, turning } from "./motion.ts";
import { BLANK, type Page } from "./pageMaterial.ts";

const TWIST = 0.16, LIFTED = 0.007, GRABBED = 0.02;
type Turn = { leaf: Leaf; on: boolean; t: number };
export type Spread = ReturnType<typeof createSpread>;

export function createSpread(body: Body) {
  const { leaves, register } = body, rank = () => [...leaves].sort((a, b) => a.order - b.order);
  let first: number | undefined, pages: [Page, Page] = [BLANK, BLANK], turn: Turn | undefined;
  const finish = () => {
    if (!turn) return;
    const { leaf, on } = turn;
    leaf.at = on ? 1 : 0; leaf.curl = leaf.twist = 0;
    turn = undefined;
    // Zurückgeblättert liegt das alte rechte Blatt darunter und wird links unten zum Vorrat.
    if (!on) { const last = rank().at(-1)!; last.at = 1; last.order = rank()[0]!.order - 1; }
    restOn(leaves, ...pages);
  };
  const begin = (on: boolean, left: Page, right: Page) => {
    const list = rank(), top = list.at(-1)!, beside = list.at(-2)!, under = list.at(-3)!, spare = list[0]!;
    if (on) { top.set(pages[1], left); spare.at = 0; spare.order = top.order + 1; spare.set(right, BLANK); turn = { leaf: top, on, t: 0 }; }
    else { beside.set(right, pages[0]); under.set(BLANK, left); turn = { leaf: beside, on, t: 0 }; }
  };
  const corners = (dt: number, dialog: HTMLElement | undefined) => {
    const list = rank(), wish = (side: "on" | "back") => { const el = dialog?.querySelector(`[data-turn="${side}"]:not([hidden])`); return !el || turn ? 0 : el.matches(":hover, :focus-visible") ? GRABBED : LIFTED; };
    let moved = false;
    for (const [leaf, side] of [[list.at(-1)!, "on"], [list.at(-2)!, "back"]] as const) {
      const step = (wish(side) - leaf.corner) * (1 - Math.exp(-dt / 0.09));
      if (Math.abs(step) > 1e-5) { leaf.corner += step; moved = true; }
    }
    return moved;
  };
  return {
    finish,
    /** `still`: ohne Blättern, beim Aufschlagen und mit „Bewegung verringern“. Wahr, wenn ein Blatt umschlägt. */
    show(next: number, left: Page, right: Page, list: Page | undefined, still: boolean): boolean {
      finish();
      const from = first;
      first = next;
      register.wanted = list !== undefined;
      if (list) register.set(list, list);
      if (still || from === undefined || from === next) { pages = [left, right]; restOn(leaves, left, right); return false; }
      begin(next > from, left, right);
      pages = [left, right];
      return true;
    },
    /** Lose Blätter beim Auf- und Zuklappen: Das letzte trägt die linke Seite. */
    loose(at: readonly number[], curl: (at: number) => number) { rank().slice(0, at.length).forEach((leaf, i) => { leaf.at = at[i]!; leaf.curl = curl(at[i]!) * 0.8; leaf.twist = TWIST; }); },
    /** Ein Bild weiter. Wahr, solange sich ein Blatt bewegt. */
    frame(dt: number, dialog: HTMLElement | undefined): boolean {
      const moved = corners(dt, dialog);
      if (!turn) return moved;
      turn.t += dt;
      const { leaf, on, t } = turn;
      leaf.at = turning(t, on); leaf.curl = curlAt(leaf.at, on); leaf.twist = on ? TWIST : -TWIST;
      if (t >= TURN) finish();
      return true;
    },
    has: (page: Page) => page === pages[0] || page === pages[1] || leaves.some((l) => l.has(page)) || register.has(page),
    clear() { finish(); first = undefined; pages = [BLANK, BLANK]; body.dispose(); },
  };
}
