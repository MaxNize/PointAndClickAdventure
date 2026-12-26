// Kupferner Stern vor einem Rezept, das in dieser Sitzung neu ist und dessen Seite noch niemand angesehen hat.
import type { CSSProperties } from "react";

export const Star = ({ style }: { style?: CSSProperties }) => (
  <span className="recipe-star" style={style} data-star>
    <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-19 4-7 14-13 8-3 19 0 8 4 14 14 4 8 0 19-4 8-14 14-8 4-19 0-8-3-14-13-4-7z" /></svg>
    <span className="recipe-star__text">neu: </span>
  </span>
);
