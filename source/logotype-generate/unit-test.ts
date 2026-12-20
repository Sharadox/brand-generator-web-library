import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { LogotypeSettings, PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { DrawnPhrase } from "@sharadox/brand-generator-web-library/logotype-generate/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { readInput } from "@sharadox/brand-generator-web-library/input-read";
import { generateLogotype, selects } from "@sharadox/brand-generator-web-library/logotype-generate";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { applyCasing, placedGuides, placeText, writeText } from "@sharadox/brand-generator-web-library/text-write";
import { specifyLines, writeLines } from "@sharadox/brand-generator-web-library/line-write";
import { DEFAULT_BACKGROUND } from "@sharadox/brand-generator-web-library/brand-generate/default-background";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

const read = (path: string) => readFileSync(join(process.cwd(), "source", path), "utf8");
const design = new BrandDesign(readConfiguration(JSON.parse(read("configuration-read/test-fixture/sharadox.json"))));
const { configuration } = design;
const logotype = configuration.logotype as LogotypeSettings;
const font = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
const icon = readInput(design, read("icon-generate/test-fixture/input.svg"), configuration.icon.palette);
const background = readInput(design, DEFAULT_BACKGROUND, configuration.background.palette);
/** The brand's name, and its description in its two palettes: middleground (added to the logotype) and foreground. */
const [name, , description, describedForeground] = configuration.phrases as [
  PhraseSettings,
  PhraseSettings,
  PhraseSettings,
  PhraseSettings,
];
const english = "Technologies That Simplify the World";
const portuguese = "Tecnologias que Simplificam o Mundo";

/** A phrase drawn left to right in its first typeface, weight and casing, as the text generator draws it. */
function draw(settings: PhraseSettings, value: string, item: string[] = []): DrawnPhrase {
  const text = applyCasing(value, settings.casings[0]!);
  const layout = font.layout(text);
  const placement = placeText(layout, "left-to-right", false);
  return {
    settings,
    item,
    direction: "left-to-right",
    fonts: [settings.typefaces[0]!, settings.weights[0]!, settings.casings[0]!],
    width: placement.width,
    height: placement.height,
    template: placedGuides(placement),
    index: writeText(font, layout, placement, text, settings.name),
  };
}

const sharadox = draw(name, "Sharadox");
const descriptions = [draw(description, english, ["english"]), draw(description, portuguese, ["portuguese"])];
const drawn = [
  sharadox,
  ...descriptions,
  draw(describedForeground, english, ["english"]),
  draw(describedForeground, portuguese, ["portuguese"]),
];
const brand = generateLogotype(design, logotype, drawn, icon, background);
const find = (folder: string, documents = brand) => documents.find((document) => document.folder.join("/") === folder)!;
const resolved = (folder: string) => {
  const document = find(folder);
  return readXml(writeXml(design.resolve(document.tree, document.style)));
};
const label = (node: XmlNode) => node.attributes.find(([key]) => key === "inkscape:label")![1];
const indexLayer = (folder: string, documents = brand) => find(folder, documents).tree.children[1]!;
const plain = "logotype/left-to-right/left-to-right/sans-serif/emphasis/emphasis";
/** The logotype's settings with one added phrase selection and no backgrounds. */
const only = (add: LogotypeSettings["add"], directions = ["left-to-right"]): LogotypeSettings => ({
  ...logotype,
  add,
  directions,
  cornerStyles: ["square"],
  colorStyles: ["black"],
  backgrounds: undefined,
});

test("writes every logotype of the brand once: directions, corner and color styles, added phrases, backgrounds", () => {
  const folders = brand.map(({ folder }) => folder.join("/"));
  expect(brand).toHaveLength(1116);
  expect(new Set(folders).size).toBe(1116);
  expect(brand.filter(({ folder }) => !folder.includes("add"))).toHaveLength(48);
});

test("writes the committed left-to-right rounded logotype", () => {
  expect(resolved(`${plain}/rounded/black/brand`)).toEqual(
    readXml(read("logotype-generate/test-fixture/left-to-right-rounded-black.svg")),
  );
});

test("writes the committed top-to-bottom logotype, the phrase's top inset under the gap", () => {
  expect(resolved("logotype/top-to-bottom/left-to-right/sans-serif/emphasis/emphasis/square/white/brand")).toEqual(
    readXml(read("logotype-generate/test-fixture/top-to-bottom-square-white.svg")),
  );
});

test("puts the phrase first right to left and the icon above it bottom to top", () => {
  const transforms = (direction: string) =>
    indexLayer(`logotype/${direction}/left-to-right/sans-serif/emphasis/emphasis/square/black/brand`).children.map(
      ({ attributes }) => attributes.find(([key]) => key === "transform")?.[1],
    );
  expect(transforms("right-to-left")).toEqual([undefined, "translate(106.406 0)"]);
  expect(transforms("bottom-to-top")).toEqual([undefined, "translate(33.203 32)"]);
});

test("adds the selected phrases below the logotype, scaled to its width, in their own font (all of it) and palette", () => {
  const folder = `${plain}/square/black/brand/add/description/english/left-to-right/sans-serif/text/uppercase/black/middleground`;
  const added = indexLayer(folder).children[1]!;
  expect(added.attributes).toEqual([
    ["transform", expect.stringMatching(/^translate\(0 [\d.]+\) scale\([\d.]+\)$/)],
    ["style", "font-family: Geist; font-weight: 400; font-size: 22px; fill: {middleground}"],
    ["inkscape:label", "description"],
  ]);
  expect(brand.some(({ folder }) => folder.join("/").includes("uppercase/black/foreground"))).toBe(false);
});

test("adds a phrase above a bottom-to-top logotype, only scaled", () => {
  const folder =
    "logotype/bottom-to-top/left-to-right/sans-serif/emphasis/emphasis/square/black/brand/add/description/english/left-to-right/sans-serif/text/uppercase/black/middleground";
  const [moved, added] = indexLayer(folder).children;
  expect(moved!.attributes[0]![1]).toMatch(/^translate\(0 [\d.]+\)$/);
  expect(added!.attributes[0]![1]).toMatch(/^scale\([\d.]+\)$/);
});

test("puts the business card only under the selected phrase's left-to-right logotypes", () => {
  const cards = brand.filter(({ folder }) => folder.includes("business-card")).map(({ folder }) => folder);
  expect(cards).toHaveLength(36);
  expect(cards.every((folder) => folder[1] === "left-to-right" && folder.includes("description"))).toBe(true);
});

test("adds every variant of a phrase named alone, without a style when it matches the logotype's", () => {
  const documents = generateLogotype(design, only(["name"]), [sharadox], icon, background);
  const added = indexLayer(
    `${plain}/square/black/brand/add/name/left-to-right/sans-serif/emphasis/emphasis/black/brand`,
    documents,
  ).children[1]!;
  expect(added.attributes.map(([key]) => key)).toEqual(["transform", "inkscape:label"]);
});

test("adds a phrase only in the color styles it has", () => {
  const whiteOnly = { ...sharadox, settings: { ...name, name: "slogan", colorStyles: ["white"] } };
  expect(generateLogotype(design, only(["slogan"]), [sharadox, whiteOnly], icon, background)).toHaveLength(3);
});

test("writes each background once when an added phrase selects the logotype's own", () => {
  const settings = {
    ...only([{ phrase: "name", backgrounds: logotype.backgrounds }]),
    backgrounds: logotype.backgrounds,
  };
  const folders = generateLogotype(design, settings, [sharadox], icon, background).map(({ folder }) =>
    folder.join("/"),
  );
  expect(folders).toHaveLength(new Set(folders).size);
  expect(folders.filter((folder) => folder.includes("add/name/") && folder.endsWith("/background"))).toHaveLength(4);
});

test("groups an icon of several shapes, moved if needed", () => {
  const shapes = { ...icon, index: [icon.index[0]!, icon.index[0]!] };
  const documents = generateLogotype(
    design,
    only([], ["left-to-right", "right-to-left"]),
    [sharadox],
    shapes,
    background,
  );
  const group = (direction: string) =>
    indexLayer(`logotype/${direction}/left-to-right/sans-serif/emphasis/emphasis/square/black/brand`, documents)
      .children[1]!;
  expect(label(group("left-to-right"))).toBe("icon");
  expect(group("left-to-right").attributes.map(([key]) => key)).not.toContain("transform");
  expect(group("left-to-right").children).toHaveLength(2);
  expect(group("right-to-left").attributes[0]).toEqual(["transform", "translate(106.406 0)"]);
});

test("refuses an unknown logotype direction", () => {
  expect(() => generateLogotype(design, only([], ["diagonal"]), [sharadox], icon, background)).toThrow(
    "unknown logotype direction `diagonal`",
  );
});

test("writes no logotype without its phrase", () => {
  expect(generateLogotype(design, logotype, descriptions, icon, background)).toEqual([]);
});

test("selects an added phrase's variants by name, then by each listed font and palette", () => {
  const fonts = ["sans-serif", "text", "uppercase"];
  expect(selects("description", "description", fonts, "brand")).toBe(true);
  expect(selects("name", "description", fonts, "brand")).toBe(false);
  expect(selects({ phrase: "name" }, "description", fonts, "brand")).toBe(false);
  expect(selects({ phrase: "description" }, "description", fonts, "brand")).toBe(true);
  expect(selects({ phrase: "description", typefaces: ["monospace"] }, "description", fonts, "brand")).toBe(false);
  expect(selects({ phrase: "description", weights: ["emphasis"] }, "description", fonts, "brand")).toBe(false);
  expect(selects({ phrase: "description", casings: ["uppercase"] }, "description", fonts, "brand")).toBe(true);
  expect(selects({ phrase: "description", palettes: ["middleground"] }, "description", fonts, "brand")).toBe(false);
});

test("adds no phrase to a logotype without phrases to add", () => {
  expect(generateLogotype(design, only(undefined), drawn, icon, background)).toHaveLength(3);
});

/** A two-line phrase as the text generator draws it: its lines redrawn for any alignment and palette. */
function drawLines(): DrawnPhrase {
  const settings = { ...description, name: "headline", lineHeight: 22 } as PhraseSettings;
  const specified = specifyLines(
    [
      { text: "Made by Hand", style: {} },
      { text: "Made to Measure", style: { palette: "middleground" } },
    ],
    settings,
    { typeface: "sans-serif", weight: "text", casing: "text", palette: "foreground" },
  );
  const lines = (align: string, palette: string) =>
    writeLines(
      design,
      specified.map((line) => ({ ...line, palette: line.palette === "foreground" ? palette : line.palette })),
      { typeface: "sans-serif", weight: "text", casing: "text", palette },
      () => font,
      "headline",
      align,
    );
  const first = lines("start", "foreground");
  return {
    settings,
    item: ["english"],
    direction: "left-to-right",
    fonts: ["sans-serif", "text", "text"],
    width: first.width,
    height: first.height,
    template: first.template,
    index: first.index,
    inset: first.inset,
    lines,
  };
}

test("writes a logotype to its own folder, its phrase scaled in its own palette, its lines toward the icon", () => {
  const headline = drawLines();
  const settings: LogotypeSettings = {
    ...only([], ["left-to-right", "right-to-left", "top-to-bottom", "bottom-to-top"]),
    folder: "share-card",
    phrase: "headline",
    phrasePalette: "foreground",
    phraseScale: 0.5,
  };
  const documents = generateLogotype(design, settings, [headline], icon, background);
  const layer = (direction: string) =>
    indexLayer(`share-card/${direction}/english/left-to-right/sans-serif/text/text/square/black/brand`, documents);
  const left = layer("left-to-right");
  expect(left.attributes[0]![1]).toContain("fill: {foreground}");
  const [phrase, mark] = left.children;
  expect(phrase!.attributes[0]![1]).toMatch(/^translate\(40 [\d.]+\) scale\(0.5\)$/);
  expect(mark!.attributes.find(([key]) => key === "style")).toEqual(["style", "fill: {brand}; fill-rule: evenodd"]);
  // Lines line up at the start beside the icon, at the end before it, centered above or below it.
  const second = (direction: string) => layer(direction).children[0]!.children[1]!.attributes[0]![1];
  expect(second("left-to-right")).toBe("translate(0 22)");
  const first = (direction: string) => layer(direction).children[0]!.children[0]!.attributes[0]![1];
  expect(first("left-to-right")).toBe("translate(0 0)");
  expect(first("right-to-left")).toMatch(/^translate\([1-9][\d.]* 0\)$/);
  expect(second("top-to-bottom")).toBe(second("bottom-to-top"));
  const height = find(
    `share-card/top-to-bottom/english/left-to-right/sans-serif/text/text/square/black/brand`,
    documents,
  ).height;
  expect(height).toBeCloseTo(32 + 8 - 4 + headline.height * 0.5, 9);
  const template = find(
    `share-card/left-to-right/english/left-to-right/sans-serif/text/text/square/black/brand/template`,
    documents,
  ).tree.children[2]!;
  expect(template.children[0]!.attributes[1]).toEqual(["style", "stroke-width: 0.1"]);
});

test("places a logotype on canvases by its icon's size when asked", () => {
  const settings: LogotypeSettings = {
    ...only([]),
    placement: "icon",
    backgrounds: { cornerStyles: ["square"], canvases: { "1x1": ["black"] } },
  };
  const short = { ...sharadox, width: 20 };
  const documents = generateLogotype(design, settings, [short], icon, background);
  const layer = indexLayer(`${plain}/square/black/brand/add/background/1x1/square/black/background`, documents);
  expect(layer.children[1]!.attributes[0]![1]).toMatch(/scale\(16.875\)$/);
});

test("paints a gradient icon across its own box in a logotype", () => {
  const value = JSON.parse(read("configuration-read/test-fixture/sharadox.json")) as Record<string, unknown>;
  const [black, white, ...rest] = value.colorStyles as Record<string, unknown>[];
  const gold = {
    angle: 90,
    stops: [
      { offset: 0, color: "#c9a24e" },
      { offset: 1, color: "#f6e3a8" },
    ],
  };
  const golden = new BrandDesign(
    readConfiguration(
      mergeConfiguration(value, {
        colorStyles: [
          mergeConfiguration(black, { gradients: { brand: gold } }),
          mergeConfiguration(white, { gradients: { brand: gold } }),
          ...rest,
        ],
      }),
    ),
  );
  const documents = generateLogotype(
    golden,
    { ...only([]), phrasePalette: "foreground" },
    [sharadox],
    icon,
    background,
  );
  const mark = indexLayer(`${plain}/square/black/brand`, documents).children[1]!;
  expect(mark.attributes.find(([key]) => key === "style")![1]).toContain("fill: {brand 0 0 32 32}");
});

test("paints a phrase in a gradient palette across the phrase, added or not", () => {
  const value = JSON.parse(read("configuration-read/test-fixture/sharadox.json")) as Record<string, unknown>;
  const [black, white, ...rest] = value.colorStyles as Record<string, unknown>[];
  const gold = {
    angle: 90,
    stops: [
      { offset: 0, color: "#c9a24e" },
      { offset: 1, color: "#f6e3a8" },
    ],
  };
  const golden = new BrandDesign(
    readConfiguration(
      mergeConfiguration(value, {
        colorStyles: [
          mergeConfiguration(black, { gradients: { brand: gold, middleground: gold } }),
          mergeConfiguration(white, { gradients: { brand: gold, middleground: gold } }),
          ...rest,
        ],
      }),
    ),
  );
  const documents = generateLogotype(golden, only(["description"]), drawn, icon, background);
  const layer = indexLayer(`${plain}/square/black/brand`, documents);
  expect(layer.attributes[0]![1]).toContain(`fill: {brand 0 0 ${writeNumber(sharadox.width)} 32}`);
  const added = documents.find(({ folder }) =>
    folder.join("/").endsWith("/add/description/english/left-to-right/sans-serif/text/uppercase/black/middleground"),
  )!;
  expect(writeXml(added.tree)).toContain("fill: {middleground 0 0 ");
});

/** The logotype's settings in one direction, square and black, without backgrounds or added phrases, its parts asked. */
const parted = (direction: string, parts = true): LogotypeSettings => ({
  ...only(undefined, [direction]),
  parts,
});
const part = (direction: string, which: string, documents: ReturnType<typeof generateLogotype>) =>
  find(`logotype/${direction}/left-to-right/sans-serif/emphasis/emphasis/square/black/brand/part/${which}`, documents);
const transforms = (node: XmlNode) =>
  node.children.map(({ attributes }) => attributes.find(([key]) => key === "transform")?.[1]);

test("writes no parts unless asked", () => {
  const documents = generateLogotype(design, parted("left-to-right", false), drawn, icon, background);
  expect(documents.some(({ folder }) => folder.includes("part"))).toBe(false);
});

test("writes a left-to-right logotype's two parts side by side, cut at the icon's edge (the gap goes with the phrase), with no image", () => {
  const settings = parted("left-to-right");
  const documents = generateLogotype(design, settings, drawn, icon, background);
  const whole = find(`${plain}/square/black/brand`, documents);
  const [iconPart, phrasePart] = [part("left-to-right", "icon", documents), part("left-to-right", "phrase", documents)];
  // The icon's part is exactly its square: at any whole-pixel height its width is whole pixels too, so the phrase's
  // part starts on a pixel and draws exactly as in the whole.
  const split = icon.width;
  expect(iconPart.width).toBeCloseTo(split, 9);
  expect(phrasePart.width).toBeCloseTo(whole.width - split, 9);
  expect([iconPart.height, phrasePart.height]).toEqual([whole.height, whole.height]);
  expect(iconPart.exports).toEqual({ png: false });
  expect(phrasePart.exports).toEqual({ png: false });
  const wholeIndex = transforms(whole.tree.children[1]!);
  // The phrase comes first in the whole; each part keeps only its own, moved by where its part starts.
  expect(wholeIndex[0]).toMatch(/^translate\(([\d.]+) ([\d.]+)\)/);
  expect(transforms(phrasePart.tree.children[1]!)).toEqual([
    wholeIndex[0]!.replace(/^translate\(([\d.]+) /, (_, x: string) => `translate(${writeNumber(Number(x) - split)} `),
  ]);
  expect(transforms(iconPart.tree.children[1]!)).toEqual([wholeIndex[1]]);
  expect(phrasePart.tree.attributes).toContainEqual(["viewBox", `0 0 ${writeNumber(whole.width - split)} 32`]);
  // Each with its guides, and both together.
  for (const which of ["icon", "phrase"])
    for (const variant of ["template", "add/template"])
      expect(find(`${plain}/square/black/brand/part/${which}/${variant}`, documents)).toBeDefined();
});

test("writes a right-to-left logotype's phrase part first, and a top-to-bottom one's parts one above the other", () => {
  const settings = parted("right-to-left");
  const documents = generateLogotype(design, settings, drawn, icon, background);
  const whole = find("logotype/right-to-left/left-to-right/sans-serif/emphasis/emphasis/square/black/brand", documents);
  const phraseWidth = whole.width - icon.width - settings.gap / 2;
  expect(part("right-to-left", "phrase", documents).width).toBeCloseTo(phraseWidth + settings.gap / 2, 9);
  expect(part("right-to-left", "icon", documents).width).toBeCloseTo(icon.width, 9);
  expect(transforms(part("right-to-left", "icon", documents).tree.children[1]!)).toEqual(["translate(0 0)"]);

  const vertical = generateLogotype(design, parted("top-to-bottom"), drawn, icon, background);
  const tall = find("logotype/top-to-bottom/left-to-right/sans-serif/emphasis/emphasis/square/black/brand", vertical);
  const top = part("top-to-bottom", "icon", vertical);
  const bottom = part("top-to-bottom", "phrase", vertical);
  expect(top.width).toBe(tall.width);
  expect(bottom.width).toBe(tall.width);
  expect(top.height + bottom.height).toBeCloseTo(tall.height, 9);
  expect(top.height).toBe(icon.height);

  const upward = generateLogotype(design, parted("bottom-to-top"), drawn, icon, background);
  const high = find("logotype/bottom-to-top/left-to-right/sans-serif/emphasis/emphasis/square/black/brand", upward);
  expect(part("bottom-to-top", "phrase", upward).height + part("bottom-to-top", "icon", upward).height).toBeCloseTo(
    high.height,
    9,
  );
  expect(part("bottom-to-top", "icon", upward).height).toBe(icon.height);
});
