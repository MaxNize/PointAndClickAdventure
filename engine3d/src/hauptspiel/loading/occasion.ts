/** Ein Raum des Ladebildschirms: Aufnahmen derselben Kamera, dunkel und hell, die zweite blendet mit dem Ladestand auf. `front`: Vordergrund
 *  als eigene Ebene mit durchsichtigem Rest, er zieht schneller vorbei als der Raum dahinter. Wie sie entstehen: docs/ladebildschirm.md */
export type Picture = { dark: string; lit: string; front?: string };
/** Warum geladen wird. Ohne `chapter` steht der Name des Spiels auf der Linie und danach folgt der Titel, mit `chapter` die Karte des Kapitels wie am Ende des Abschieds im Prolog. */
export type Occasion = { chapter?: { name: string; below: string }; /** Das erste Bild beginnt jedes Laden */ pictures: readonly Picture[] };
