// Maßwerk vor jedem Fenster der zweiten Richtung: im Kopf ein Fächer, darunter bleibt der Blick frei bis auf zwei schmale Sprossen.
const HEAD = "M0 122H200M100 122V0M100 122L28 22M100 122L172 22", BARS = "M66 122V440M134 122V440M0 300H200";

export const Tracery = () => (
  <svg className="pane__lead" viewBox="0 0 200 440" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none">
      <path className="pane__shade" d={HEAD} vectorEffect="non-scaling-stroke" /><path className="pane__rim" d={HEAD} vectorEffect="non-scaling-stroke" transform="translate(-.9 -.7)" />
      <path className="pane__shade pane__shade--thin" d={BARS} vectorEffect="non-scaling-stroke" />
    </g>
  </svg>
);
