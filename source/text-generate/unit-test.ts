import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { AssetDocument } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { Phrase } from "@sharadox/brand-generator-web-library/phrase-read/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { readInput } from "@sharadox/brand-generator-web-library/input-read";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { generateText, isCharacterFolder } from "@sharadox/brand-generator-web-library/text-generate";
import { DEFAULT_BACKGROUND } from "@sharadox/brand-generator-web-library/brand-generate/default-background";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";

const read = (path: string) => readFileSync(join(process.cwd(), "source", path), "utf8");
const design = new BrandDesign(readConfiguration(JSON.parse(read("configuration-read/test-fixture/sharadox.json"))));
const { configuration } = design;
const semiBold = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
/** Every typeface and weight drawn with the one font file the tests have. */
const font = () => semiBold;
const icon = readInput(design, read("icon-generate/test-fixture/input.svg"), configuration.icon.palette);
const background = readInput(design, DEFAULT_BACKGROUND, configuration.background.palette);
const [name, product, description, describedBrand, email] = configuration.phrases as [
  PhraseSettings,
  PhraseSettings,
  PhraseSettings,
  PhraseSettings,
  PhraseSettings,
];
const english = "Technologies That Simplify the World";
const portuguese = "Tecnologias que Simplificam o Mundo";
/** The brand's phrases, as read from its inputs. */
const phrases: Phrase[] = [
  { folder: ["name"], value: "Sharadox", settings: name },
  { folder: ["design", "name"], value: "Design", settings: product },
  { folder: ["description", "english"], value: english, settings: description },
  { folder: ["description", "portuguese"], value: portuguese, settings: description },
  { folder: ["description", "english"], value: english, settings: describedBrand },
  { folder: ["description", "portuguese"], value: portuguese, settings: describedBrand },
  { folder: ["email", "address"], value: "contact@sharadox.com", settings: email },
];
const brand = generateText(design, phrases, icon, background, font);
const folders = (documents: AssetDocument[]) => documents.map(({ folder }) => folder.join("/"));
const find = (folder: string, documents = brand.documents) =>
  documents.find((document) => document.folder.join("/") === folder)!;
const resolved = (folder: string) => {
  const document = find(folder);
  return readXml(writeXml(design.resolve(document.tree, document.style)));
};
/** One phrase's settings: one typeface, weight, casing, color style and palette, no backgrounds. */
const settings = (change: Partial<PhraseSettings> = {}): PhraseSettings => ({
  ...name,
  colorStyles: ["black"],
  backgrounds: undefined,
  ...change,
});

test("writes every text asset of the brand once, with the folders it owns", () => {
  const written = new Set(folders(brand.documents));
  expect(written.size).toBe(2142);
  const count = (top: string) => [...written].filter((folder) => folder.split("/")[0] === top).length;
  expect(["name", "design", "description", "email", "website", "logotype"].map(count)).toEqual([
    30, 30, 72, 318, 180, 1116,
  ]);
  expect(brand.folders.slice(0, 5)).toEqual(["name", "design", "description", "email", "website"]);
});

test("writes the characters the phrases use, only in the variants they use", () => {
  expect([...brand.folders.slice(5)].sort()).toEqual(
    "a at-sign c d e f full-stop g h i l m n o p q r s t u w x y".split(" "),
  );
  const variants = folders(brand.documents).filter(
    (folder) => folder.startsWith("s/") && !folder.includes("template") && !folder.includes("background/"),
  );
  expect(variants.sort()).toEqual([
    "s/left-to-right/sans-serif/emphasis/lowercase/black/brand",
    "s/left-to-right/sans-serif/emphasis/lowercase/white/brand",
    "s/left-to-right/sans-serif/emphasis/uppercase/black/brand",
    "s/left-to-right/sans-serif/emphasis/uppercase/white/brand",
    "s/left-to-right/sans-serif/interactive/lowercase/black/foreground",
    "s/left-to-right/sans-serif/interactive/lowercase/white/foreground",
    "s/left-to-right/sans-serif/text/uppercase/black/foreground",
    "s/left-to-right/sans-serif/text/uppercase/black/middleground",
    "s/left-to-right/sans-serif/text/uppercase/white/foreground",
    "s/left-to-right/sans-serif/text/uppercase/white/middleground",
  ]);
});

test("writes the committed name", () => {
  expect(resolved("name/left-to-right/sans-serif/emphasis/emphasis/white/brand")).toEqual(
    readXml(read("text-generate/test-fixture/name-white.svg")),
  );
});

test("writes the committed uppercase S character", () => {
  expect(resolved("s/left-to-right/sans-serif/emphasis/uppercase/black/brand")).toEqual(
    readXml(read("text-generate/test-fixture/s-uppercase-black.svg")),
  );
});

test("writes no logotype without an icon", () => {
  const { documents } = generateText(design, phrases.slice(0, 1), undefined, background, font);
  expect(documents.length).toBeGreaterThan(0);
  expect(documents.some(({ folder }) => folder[0] === "logotype")).toBe(false);
});

test("draws the characters in the logotype's color styles too", () => {
  const blackName = { ...phrases[0]!, settings: settings() };
  const characters = folders(generateText(design, [blackName], icon, background, font).documents).filter(
    (folder) => folder.startsWith("x/") && folder.split("/").length === 7,
  );
  expect(characters).toEqual([
    "x/left-to-right/sans-serif/emphasis/lowercase/black/brand",
    "x/left-to-right/sans-serif/emphasis/lowercase/white/brand",
  ]);
});

test("draws a logotype with a phrase added by name", () => {
  const withProduct = new BrandDesign({
    ...configuration,
    logotype: { ...configuration.logotype!, add: ["design/name"] },
  });
  const { documents } = generateText(withProduct, phrases.slice(0, 2), icon, background, font);
  expect(folders(documents).some((folder) => folder.includes("/square/black/brand/add/design/name/"))).toBe(true);
  const plain = new BrandDesign({ ...configuration, logotype: { ...configuration.logotype!, add: undefined } });
  expect(
    folders(generateText(plain, phrases.slice(0, 2), icon, background, font).documents).some((folder) =>
      folder.includes("/add/design/"),
    ),
  ).toBe(false);
});

test("stacks a vertical phrase's characters, centered in their column", () => {
  const vertical = {
    ...phrases[0]!,
    value: "Si",
    settings: settings({ directions: ["top-to-bottom"], reversed: true }),
  };
  const { documents } = generateText(design, [vertical], undefined, background, font);
  const character = find("i/top-to-bottom/sans-serif/emphasis/lowercase/black/brand", documents);
  const layer = character.tree.children[1]!;
  expect(layer.children).toHaveLength(1);
  expect(layer.children[0]!.attributes).toEqual([
    ["transform", expect.stringMatching(/^translate\([\d.]+ 0\)$/)],
    ["inkscape:label", "i"],
  ]);
  expect(find("name/top-to-bottom/sans-serif/emphasis/emphasis/black/brand", documents).height).toBe(54);
});

test("labels a labeled phrase only left to right, and owns only its QR labels' folders", () => {
  const labeled = {
    ...email.labeled!,
    labels: [...email.labeled!.labels, { text: "Note", extent: "whole", side: "top" }],
    radii: { square: 0 },
    colorStyles: ["black"],
    backgrounds: undefined,
    qr: { ...email.labeled!.qr!, assets: { ...email.labeled!.qr!.assets!, kinds: ["code"], backgrounds: undefined } },
  };
  const address = {
    ...phrases[6]!,
    settings: settings({
      ...email,
      directions: ["left-to-right", "top-to-bottom"],
      labeled,
      colorStyles: ["black"],
      backgrounds: undefined,
    }),
  };
  const result = generateText(design, [address], undefined, background, font);
  expect(result.folders.slice(0, 3)).toEqual(["email", "website", "c"]);
  expect(result.folders).not.toContain("note");
  const labels = folders(result.documents).filter((folder) => folder.includes("/add/qr-code/"));
  expect(labels.every((folder) => folder.startsWith("email/address/left-to-right/"))).toBe(true);
  expect(labels).toHaveLength(3);
});

test("writes no QR code asset for a labeled phrase without QR assets", () => {
  const labeled = { ...email.labeled!, qr: { ...email.labeled!.qr!, assets: undefined } };
  const address = { ...phrases[6]!, settings: { ...email, labeled } };
  const result = generateText(design, [address], undefined, background, font);
  expect(result.folders.slice(0, 2)).toEqual(["email", "c"]);
  expect(folders(result.documents).some((folder) => folder.includes("/qr-code/code/"))).toBe(false);
});

test("writes nothing without phrases", () => {
  expect(generateText(design, [], icon, background, font)).toEqual({ documents: [], folders: [] });
});

test("tells a character folder: a single character or a named one", () => {
  expect(isCharacterFolder("s")).toBe(true);
  expect(isCharacterFolder("é")).toBe(true);
  expect(isCharacterFolder("full-stop")).toBe(true);
  expect(isCharacterFolder("at-sign")).toBe(true);
  expect(isCharacterFolder("logotype")).toBe(false);
});
