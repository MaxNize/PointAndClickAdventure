// Vitas Koffer, wie sie ihn an den Toren vor sich her trägt: derselbe wie `tore-koffer`, nur ohne Raumteil und Klickkörper.
// Ursprung: Mitte der Standfläche.
import { defineAsset } from "../kit/index.ts";
import { suitcase } from "../koffer/index.ts";
import { wintry } from "../tore-koffer/index.ts";

export default defineAsset({ ...suitcase, id: "tore-koffer-hand", build: async (kit) => wintry(await suitcase.build(kit)) });
