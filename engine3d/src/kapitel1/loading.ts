// Laden von Kapitel 1: seine Räume und seine Karte. Name nach docs/creative/story/game/kapitel.md.
import type { Occasion } from "../hauptspiel/loading/occasion.ts";
import passageDark from "../hauptspiel/loading/bilder/lehrgang-dunkel.avif";
import passageLit from "../hauptspiel/loading/bilder/lehrgang-hell.avif";
import classroomDark from "../hauptspiel/loading/bilder/lehrsaal-dunkel.avif";
import classroomLit from "../hauptspiel/loading/bilder/lehrsaal-hell.avif";
import classroomFront from "../hauptspiel/loading/bilder/lehrsaal-vorn.avif";
import studyDark from "../hauptspiel/loading/bilder/professorenzimmer-dunkel.avif";
import studyLit from "../hauptspiel/loading/bilder/professorenzimmer-hell.avif";

export const CHAPTER_1: Occasion = { chapter: { name: "ALBEDO", below: "Stille Gesichter" }, pictures: [{ dark: studyDark, lit: studyLit }, { dark: classroomDark, lit: classroomLit, front: classroomFront }, { dark: passageDark, lit: passageLit }] };
