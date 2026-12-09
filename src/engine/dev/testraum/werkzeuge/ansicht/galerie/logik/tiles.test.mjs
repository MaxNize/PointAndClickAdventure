// Tests zur Asset-Galerie (FA-DEV-23): Kacheln je Art aus einem ContentIndex, Fehler an der Kachel, Props nicht in der
// Summe, und „Auf die Bühne“ als Änderung am Setup. Dazu die Prop-Kacheln mit Kategorie und Tags (FA-DEV-25).
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../../../../../core/content/load.ts";
import { emptySetup } from "../../../../setup/setup.ts";
import { stageChange } from "./stage.ts";
import { galleryGroups, summarizeErrors, TILE_KINDS, TILE_SOURCES } from "./tiles.ts";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>';
const item = (id, type, dir = `content/items/${id}`, svgs = { iconSvg: SVG, worldSvg: SVG }) => [
  id, { def: { id, type }, file: `${dir}/item.json`, ...svgs },
];
const anim = (...views) => ({ views: Object.fromEntries(views.map((v) => [v, { tracks: [] }])) });
const character = (id, animations, svg = SVG) => [id, { def: { id, name: id }, svg: svg || undefined, animations, file: `content/characters/${id}/character.json` }];

const prop = (id, category, tags, svg = SVG) => [id, { def: { id, name: id, ...(tags === undefined ? {} : { tags }) }, svg: svg || undefined, category, file: `content/props/${category}/${id}/prop.json` }];

const content = () => ({
  ...emptyContentIndex(),
  items: new Map([
    item("kugel", "quest"),
    item("trank", "alchemie", "content/items/alchemie/trank", { iconSvg: SVG }),
    item("stein", "quest", "content/items/stein", { worldSvg: SVG }),
    item("leer", "quest", "content/items/leer", {}),
  ]),
  rooms: new Map([["raum-b", { def: { id: "raum-b" }, svg: SVG, file: "content/rooms/raum-b/room.json" }], ["raum-a", { def: { id: "raum-a", props: [{ prop: "hocker", x: 100, y: 900 }] }, svg: SVG, file: "content/rooms/raum-a/room.json" }]]),
  characters: new Map([
    character("figur-a", { idle: anim("side", "front") }),
    character("figur-b", { idle: anim("front") }, ""),
    character("figur-c", undefined),
  ]),
  props: new Map([
    prop("hocker", "moebel", ["testraum", "holz"]),
    prop("farn", "pflanzen", undefined),
    prop("alt", "pflanzen", [], ""),
  ]),
});

/** Nur die Arten von FA-DEV-23: Prop-Kacheln (FA-DEV-25) zählen getrennt davon. */
const KINDS_23 = TILE_KINDS.filter((k) => k !== "prop");
const tiles = (groups) => groups.flatMap((g) => g.tiles).filter((t) => KINDS_23.includes(t.kind));
const propTiles = (groups) => groups.flatMap((g) => g.tiles).filter((t) => t.kind === "prop");
const keys = (groups, kind) => tiles(groups).filter((t) => t.kind === kind).map((t) => t.key);
const views = (id) => ["side", "front", "back"].map((v) => `character-view:${id}:${v}`);

test("FA-DEV-23: je icon.svg und je world.svg eines Gegenstands eine Kachel, ohne beide ein Hinweis", () => {
  const groups = galleryGroups(content(), []);
  assert.deepEqual(keys(groups, "icon"), ["icon:kugel", "icon:trank"]);
  assert.deepEqual(keys(groups, "world"), ["world:kugel", "world:stein"]);
  assert.deepEqual(groups.find((g) => g.group === "items").without, ["leer (ohne icon.svg und world.svg)"]);
});

test("FA-DEV-23: je Raum eine Kachel, nach ID", () => {
  assert.deepEqual(keys(galleryGroups(content(), []), "room"), ["room:raum-a", "room:raum-b"]);
});

test("FA-DEV-23: je Figur die drei Ansichten des Vertrags, auch ohne animations.json und ohne character.svg", () => {
  const groups = galleryGroups(content(), []);
  assert.deepEqual(keys(groups, "character-view"), [...views("figur-a"), ...views("figur-b"), ...views("figur-c")]);
  // figur-c hat keine animations.json, figur-a nutzt in animations.json nur zwei Ansichten: trotzdem je drei Kacheln.
  assert.equal(tiles(groups).find((t) => t.id === "figur-c").svg, SVG);
  // Ohne character.svg bleibt die Kachel, die Darstellung meldet den Fehler.
  assert.equal(tiles(groups).find((t) => t.id === "figur-b").svg, undefined);
  assert.deepEqual(groups.find((g) => g.group === "characters").without, []);
});

test("FA-DEV-23: Summe der Kacheln = icon.svg + world.svg + Räume + Figur × Ansicht, Props nicht darunter", () => {
  const all = tiles(galleryGroups(content(), []));
  assert.equal(all.length, 2 + 2 + 2 + 3 * 3);
  assert.equal(all.some((t) => t.id === "hocker"), false);
});

test("FA-DEV-23: eine weitere Art kommt als weitere Quelle dazu", () => {
  const extra = { group: "extra", title: "Extra", tiles: () => [{ kind: "icon", key: "icon:extra", id: "extra", svg: SVG, file: "" }] };
  const groups = galleryGroups(content(), [], [...TILE_SOURCES, extra]);
  assert.deepEqual(groups.map((g) => g.group), ["items", "rooms", "characters", "props", "extra"]);
  assert.deepEqual(groups.at(-1).tiles.map((t) => t.key), ["icon:extra"]);
});

test("FA-DEV-25: je Prop genau eine Kachel mit Kategorie (Ordner) und Tags (prop.json), nach ID sortiert", () => {
  const groups = galleryGroups(content(), []);
  assert.deepEqual(propTiles(groups).map((t) => t.key), ["prop:alt", "prop:farn", "prop:hocker"]);
  assert.equal(groups.find((g) => g.group === "props").title, "Props");
  const byId = Object.fromEntries(propTiles(groups).map((t) => [t.id, t]));
  assert.deepEqual([byId.hocker.category, byId.hocker.tags], ["moebel", ["testraum", "holz"]]);
  // Ohne `tags` in prop.json: leere Liste, die Kategorie bleibt der Ordner.
  assert.deepEqual([byId.farn.category, byId.farn.tags], ["pflanzen", []]);
  assert.equal(byId.hocker.file, "content/props/moebel/hocker/prop.svg");
  assert.equal(byId.hocker.svg, SVG);
});

test("FA-DEV-25: Prop-Kacheln zählen getrennt, die Kacheln aus FA-DEV-23 bleiben gleich", () => {
  const groups = galleryGroups(content(), []);
  assert.equal(propTiles(groups).length, 3);
  assert.equal(tiles(groups).length, 2 + 2 + 2 + 3 * 3);
  assert.equal(tiles(groups).some((t) => t.kind === "prop"), false);
  // Ohne Props im Inhalt gibt es die Gruppe weiter, leer.
  assert.deepEqual(galleryGroups(emptyContentIndex(), []).find((g) => g.group === "props").tiles, []);
});

test("FA-DEV-25: ohne prop.svg bleibt die Kachel, Befunde zu prop.svg markieren sie, Befunde zu prop.json nicht", () => {
  const errors = [
    { code: "svg.parse", file: "content/props/moebel/hocker/prop.svg", message: "" },
    { code: "content.schema", file: "content/props/moebel/hocker/prop.json", message: "" },
  ];
  const byId = Object.fromEntries(propTiles(galleryGroups(content(), errors)).map((t) => [t.id, t]));
  assert.deepEqual(byId.hocker.errors.map((e) => e.code), ["svg.parse"]);
  assert.deepEqual(byId.farn.errors, []);
  assert.equal(byId.alt.svg, undefined);
});

test("FA-DEV-23: nur Befunde zur SVG-Datei markieren die Kachel, bei Figuren nur zur eigenen Ansicht", () => {
  const svg = "content/characters/figur-a/character.svg";
  const errors = [
    { code: "svg.parse", file: "content/items/kugel/icon.svg", message: "" },
    { code: "item.x", file: "content/items/alchemie/trank/item.json", message: "" },
    { code: "content.flag-never-set", file: "content/rooms/raum-a/room.json", message: "" },
    { code: "character.view-missing", file: svg, message: "Ansichtsgruppe „view-back“ fehlt" },
    { code: "character.anchor-missing", file: svg, message: 'view-side: Anker data-part="anchor" fehlt' },
    { code: "svg.viewbox", file: svg, message: "viewBox fehlt" },
    { code: "anderes", file: "content/items/kugelx/icon.svg", message: "" },
  ];
  const byKey = new Map(tiles(galleryGroups(content(), errors)).map((t) => [t.key, t.errors.map((e) => e.code)]));
  assert.deepEqual(byKey.get("icon:kugel"), ["svg.parse"]);
  assert.deepEqual(byKey.get("world:kugel"), []);
  assert.deepEqual(byKey.get("icon:trank"), []);
  assert.deepEqual(byKey.get("room:raum-a"), []);
  assert.deepEqual(byKey.get("character-view:figur-a:back"), ["character.view-missing", "svg.viewbox"]);
  assert.deepEqual(byKey.get("character-view:figur-a:side"), ["character.anchor-missing", "svg.viewbox"]);
  assert.deepEqual(byKey.get("character-view:figur-a:front"), ["svg.viewbox"]);
  assert.equal(byKey.size, 15);
});

test("FA-DEV-23: gleiche Fehlercodes zusammengefasst", () => {
  const e = (code, message) => ({ code, file: "f", message });
  assert.deepEqual(summarizeErrors([e("a", "1"), e("b", "2"), e("a", "3")]), [
    { code: "a", count: 2, messages: ["1", "3"] }, { code: "b", count: 1, messages: ["2"] },
  ]);
});

test("FA-DEV-23: Gegenstand mit Typ und Typordner, flacher Pfad ohne Typordner", () => {
  const all = tiles(galleryGroups(content(), []));
  const trank = all.find((t) => t.key === "icon:trank");
  assert.equal(trank.itemType, "alchemie");
  assert.equal(trank.folder, "alchemie");
  const kugel = all.find((t) => t.key === "icon:kugel");
  assert.equal(kugel.itemType, "quest");
  assert.equal("folder" in kugel, false);
});

test("FA-DEV-23: Auf die Bühne: Figur wird Spielfigur mit Blick der Ansicht, Galerie schließt", () => {
  const tile = tiles(galleryGroups(content(), [])).find((t) => t.key === "character-view:figur-a:back");
  const before = { ...emptySetup("figur-b"), playerAt: { x: 100, y: 700, facing: "left" }, tools: { galerie: { open: true, bg: "schach" } } };
  const after = stageChange(tile)(before);
  assert.equal(after.player, "figur-a");
  assert.deepEqual(after.playerAt, { x: 100, y: 700, facing: "back" });
  assert.deepEqual(after.tools, { galerie: { bg: "schach" } });
  assert.equal(stageChange(tile)(emptySetup("")).playerAt, undefined);
});

test("FA-DEV-23: Auf die Bühne: Raum wird Bühne, Gegenstand steht neben der Spielfigur, Icon hat keinen Weg", () => {
  const all = tiles(galleryGroups(content(), []));
  const setup = { ...emptySetup("figur-a"), playerAt: { x: 500, y: 800, facing: "front" }, tools: { galerie: { open: true } } };
  const room = stageChange(all.find((t) => t.key === "room:raum-b"))(setup);
  assert.deepEqual(room.stage, { kind: "room", id: "raum-b" });
  assert.deepEqual(room.tools, {});
  const placed = stageChange(all.find((t) => t.key === "world:kugel"))(setup);
  assert.deepEqual(placed.placed, [{ kind: "item", ref: "kugel", x: 700, y: 800, facing: "front" }]);
  assert.equal(stageChange(all.find((t) => t.key === "icon:kugel")), undefined);
});
