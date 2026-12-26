// Andere Darstellung des aufgeschlagenen Buchs. Die Doppelseite bleibt dabei im Fenster und trägt Knöpfe, Fokus und Vorlesetext. Sie weiß
// nichts von der Bühne: Diese setzt selbst `data-stage` am Fenster, und ihr Stylesheet blendet Papier und Schrift aus. Kann sie gerade
// nicht, lässt sie es weg, und die Doppelseite ist zu sehen.
import type { BookView } from "./bookControl.ts";

export type BookStage = {
  /** Nach jedem Rendern des offenen Buchs, auch nach Umblättern und Herstellen */
  show(dialog: HTMLElement, view: BookView): void;
  /** Das Buch ist zu, sein Fenster ist gleich weg. Die Bühne darf noch zuklappen. */
  hide(): void;
  /** Bringt laufende Bewegungen sofort ans Ende. Wahr, wenn etwas lief. */
  skip(): boolean;
};
