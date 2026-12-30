/** Ein Raum des Ladebildschirms: Aufnahmen derselben Kamera, dunkel und hell, die zweite blendet mit dem Ladestand auf. `front`: Vordergrund
 *  als eigene Ebene mit durchsichtigem Rest, er zieht schneller vorbei als der Raum dahinter. Wie sie entstehen: docs/ladebildschirm.md */
export type Picture = { dark: string; lit: string; front?: string };
/** Warum geladen wird. Ohne `chapter` steht der Name des Spiels auf der Linie, mit `chapter` die Karte des Kapitels wie am Ende des Abschieds im Prolog. */
export type Occasion = { chapter?: { name: string; below: string }; /** Das erste Bild beginnt jedes Laden */ pictures: readonly Picture[] };
/** Je Kapitel einer, ein einzelnes Spiel hat nur den ersten */
export type Occasions = readonly [Occasion, ...Occasion[]];
/** Der Anlass zum Kapitel des Stands (`TitleProps.chapter`). Ohne Stand beginnt es vorn. */
export const occasionOf = (occasions: Occasions, chapter = 0): Occasion => occasions[chapter] ?? occasions[0];
