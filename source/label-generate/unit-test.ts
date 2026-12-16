import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { LabeledSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { LabeledPhrase } from "@sharadox/brand-generator-web-library/label-generate/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { readInput } from "@sharadox/brand-generator-web-library/input-read";
import {
  generateLabels,
  generateQrCodes,
  labelCodes,
  writeDashes,
} from "@sharadox/brand-generator-web-library/label-generate";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { placeText, writeText } from "@sharadox/brand-generator-web-library/text-write";
import { DEFAULT_BACKGROUND } from "@sharadox/brand-generator-web-library/brand-generate/default-background";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";

const fixture = (name: string) => readFileSync(join(process.cwd(), "source/label-generate/test-fixture", name), "utf8");
const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const font = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
const background = readInput(design, DEFAULT_BACKGROUND, design.configuration.background.palette);
/** The brand's email labels: a website QR code above the domain, an email QR code below the whole address. */
const email = design.configuration.phrases.find(({ name }) => name === "email")!.labeled!;
const address = "contact@sharadox.com";

/** Small labels without QR codes, on one corner style and color style. */
const plain: LabeledSettings = {
  folder: "label",
  labels: [{ text: "Web", extent: "domain", side: "top" }],
  typeface: "sans-serif",
  weight: "emphasis",
  palette: "foreground",
  borderOpacity: 1,
  borderWidth: 1,
  gap: 8,
  padding: 0,
  scale: 0.1,
  line: { palette: "foreground", width: 1, dash: 2, gap: 2 },
  radii: { square: 0 },
  colorStyles: ["black"],
  exports: { png: false },
};

/** A phrase `a@b` with glyphs 10, 10 and 8 wide, 2 apart. */
const small = (palettes: string[], fonts: [string, string, string] = ["sans-serif", "emphasis", "lowercase"]) =>
  ({
    item: ["email", "address"],
    direction: "left-to-right",
    fonts,
    label: "email",
    text: "a@b",
    layout: {
      glyphs: [
        { character: "a", path: "", bearing: 0, inkWidth: 10, position: 0 },
        { character: "@", path: "", bearing: 0, inkWidth: 10, position: 12 },
        { character: "b", path: "", bearing: 0, inkWidth: 8, position: 24 },
      ],
      width: 32,
    },
    index: [],
    palettes,
  }) satisfies LabeledPhrase;

function phrase(text: string, palettes = ["foreground"]): LabeledPhrase {
  const layout = font.layout(text);
  const index = writeText(font, layout, placeText(layout, "left-to-right", false), text, "email");
  return {
    item: ["email", "address"],
    direction: "left-to-right",
    fonts: ["sans-serif", "interactive", "lowercase"],
    label: "email",
    text,
    layout,
    index,
    palettes,
  };
}

const find = (node: XmlNode, label: string): XmlNode | undefined =>
  node.attributes.some(([key, value]) => key === "inkscape:label" && value === label)
    ? node
    : node.children.map((child) => find(child, label)).find(Boolean);
const indexLayer = (tree: XmlNode) => tree.children[1]!;
const attribute = (node: XmlNode, key: string) => node.attributes.find(([name]) => name === key)?.[1];

test("fills the labels' QR contents and finds the largest version they need", () => {
  expect(labelCodes(email, address)).toEqual([["https://sharadox.com", "mailto:contact@sharadox.com"], "L", 2]);
});

test("takes the whole text as the domain of a text without `@`", () => {
  const settings = { ...email, labels: [{ ...email.labels[0]!, qr: "{domain}|{whole}" }] };
  expect(labelCodes(settings, "sharadox.com")[0]).toEqual(["sharadox.com|sharadox.com"]);
});

test("gives text labels no QR content, version, and the medium error correction without QR settings", () => {
  expect(labelCodes(plain, address)).toEqual([[undefined], "M", undefined]);
});

test("spaces dashes evenly between two half dashes", () => {
  expect(writeDashes([0, 0], [16, 0], "shared", "shared", 2, 2)).toEqual([
    [
      [3, 0],
      [5, 0],
    ],
    [
      [7, 0],
      [9, 0],
    ],
    [
      [11, 0],
      [13, 0],
    ],
  ]);
});

test("draws full end dashes first and rounds the dash count's halves up", () => {
  expect(writeDashes([0, 0], [0, 16], "flush", "flush", 2, 2)).toEqual([
    [
      [0, 0],
      [0, 2],
    ],
    [
      [0, 14],
      [0, 16],
    ],
    [
      [0, 3.5],
      [0, 5.5],
    ],
    [
      [0, 7],
      [0, 9],
    ],
    [
      [0, 10.5],
      [0, 12.5],
    ],
  ]);
});

test("draws no dash in a run too short for one", () => {
  expect(writeDashes([0, 0], [2, 0], "shared", "shared", 2, 2)).toEqual([]);
});

test("writes the labels' QR codes as code and box assets, in every labeled corner style, and on backgrounds", () => {
  const documents = generateQrCodes(design, email, address, background);
  const folders = documents.map(({ folder }) => folder.join("/"));
  expect(documents).toHaveLength(360);
  expect(new Set(folders).size).toBe(360);
  expect(folders).toContain("website/qr-code/code/circle/white/foreground/template");
  expect(folders).toContain("email/qr-code/box/square/black/foreground/add/background/16x9/square/black/background");
});

test("writes the committed rounded email QR code box", () => {
  const document = generateQrCodes(design, email, address, background).find(
    ({ folder }) => folder.join("/") === "email/qr-code/box/rounded/black/foreground",
  )!;
  expect(readXml(writeXml(design.resolve(document.tree, document.style)))).toEqual(
    readXml(fixture("email-box-rounded-black.svg")),
  );
});

test("writes no QR code asset without QR assets, and none for a text label", () => {
  expect(generateQrCodes(design, plain, address, background)).toEqual([]);
  expect(generateQrCodes(design, { ...email, qr: { ...email.qr!, assets: undefined } }, address, background)).toEqual(
    [],
  );
  const mixed = { ...email, labels: [plain.labels[0]!, email.labels[1]!], radii: { sharp: 0 } };
  const documents = generateQrCodes(design, mixed, address, background);
  expect(new Set(documents.map(({ folder }) => folder.slice(0, 4).join("/")))).toEqual(
    new Set(["email/qr-code/code/sharp", "email/qr-code/box/sharp"]),
  );
});

test("styles a filled box in the label palette at its opacity, unless it is the content's palette", () => {
  const box = (settings: LabeledSettings) => {
    const document = generateQrCodes(design, settings, address, background).find(
      ({ folder }) => folder.join("/") === "email/qr-code/box/square/black/foreground",
    )!;
    return attribute(find(document.tree, "box")!, "style");
  };
  expect(box(email)).toBe("fill: none; stroke: {foreground}; stroke-opacity: 0.15; stroke-width: 1");
  expect(box({ ...email, fillOpacity: 0.5, borderOpacity: 1 })).toBe(
    "fill-opacity: 0.5; stroke: {foreground}; stroke-width: 1",
  );
  expect(box({ ...email, fillOpacity: 0.5, palette: "brand" })).toBe(
    "fill: {brand}; fill-opacity: 0.5; stroke: {brand}; stroke-opacity: 0.15; stroke-width: 1",
  );
});

test("refuses an unknown QR asset kind", () => {
  const settings = { ...email, qr: { ...email.qr!, assets: { ...email.qr!.assets!, kinds: ["sticker"] } } };
  expect(() => generateQrCodes(design, settings, address, background)).toThrow("unknown QR asset kind `sticker`");
});

test("writes the labeled phrase in every labeled corner style, phrase palette and color style, and on backgrounds", () => {
  const documents = generateLabels(design, email, phrase(address), font, background);
  const folders = documents.map(({ folder }) => folder.join("/"));
  expect(documents).toHaveLength(108);
  expect(folders).toContain(
    "email/address/left-to-right/sans-serif/interactive/lowercase/black/foreground/add/qr-code/circle/black/foreground",
  );
  expect(folders).toContain(
    "email/address/left-to-right/sans-serif/interactive/lowercase/white/foreground/add/qr-code/square/white/foreground/add/background/business-card/square/white/background",
  );
});

test("marks each label's extent with a dashed line to its QR box, the code in the phrase's palette", () => {
  const [document] = generateLabels(design, email, phrase(address), font, background);
  const index = indexLayer(document!.tree);
  expect(index.children.map((child) => attribute(child, "inkscape:label"))).toEqual([
    "email",
    "website-label",
    "email-label",
  ]);
  const website = index.children[1]!;
  expect(website.children.map(({ name, attributes }) => [name, attributes.at(-1)![1]])).toEqual([
    ["path", "line"],
    ["rect", "box"],
    ["path", "code"],
  ]);
  expect(attribute(website.children[0]!, "style")).toBe(
    "fill: none; stroke: {foreground}; stroke-opacity: 0.15; stroke-width: 1",
  );
  expect(attribute(website.children[2]!, "style")).toBeUndefined();
});

test("fills a label's QR code in its own palette when the phrase's differs", () => {
  const [document] = generateLabels(design, email, phrase(address, ["brand"]), font, background);
  expect(attribute(find(document!.tree, "code")!, "style")).toBe("fill: {foreground}");
});

test("draws a text label's dashed line exactly, the drawing moved below its chip", () => {
  const [document] = generateLabels(design, plain, small(["brand"]), font, background);
  const label = find(indexLayer(document!.tree), "web-label")!;
  expect(attribute(label.children[0]!, "d")).toBe(
    "M 24 20.7 L 24 19.7 L 25 19.7 M 32 20.7 L 32 19.7 L 31 19.7 M 27 19.7 L 29 19.7 M 28 19.7 L 28 18.7 " +
      "M 24 27.7 L 24 25.7 M 24 24.2 L 24 22.2 M 32 27.7 L 32 25.7 M 32 24.2 L 32 22.2 M 28 13.7 L 28 11.7 " +
      "M 28 17.2 L 28 15.2",
  );
  expect(attribute(label.children[0]!, "style")).toBe("fill: none; stroke: {foreground}; stroke-width: 1");
  expect(document!.folder).toEqual([
    "email",
    "address",
    "left-to-right",
    "sans-serif",
    "emphasis",
    "lowercase",
    "black",
    "brand",
    "add",
    "label",
    "square",
    "black",
    "foreground",
  ]);
});

test("writes a text label's chip and scaled text, its style only what differs from the phrase", () => {
  const [document] = generateLabels(design, plain, small(["brand"]), font, background);
  const label = find(indexLayer(document!.tree), "web-label")!;
  const [, chip, text] = label.children;
  expect(attribute(chip!, "style")).toBe("fill: none; stroke: {foreground}; stroke-width: 1");
  expect(attribute(text!, "transform")).toBe("translate(25.7241 0.5) scale(0.1)");
  expect(attribute(text!, "style")).toBe("fill: {foreground}");
  expect(find(text!, "Web")!.name).toBe("g");
});

test("keeps the text label's font when it differs from the phrase's", () => {
  const [document] = generateLabels(
    design,
    { ...plain, typeface: "monospace" },
    small(["foreground"]),
    font,
    background,
  );
  const text = find(indexLayer(document!.tree), "web-label")!.children[2]!;
  expect(attribute(text, "style")).toBe("font-family: Geist Mono; font-weight: 600; font-size: 22px");
});

test("gives a text label in the phrase's font and palette no style", () => {
  const [document] = generateLabels(design, plain, small(["foreground"]), font, background);
  const text = find(indexLayer(document!.tree), "web-label")!.children[2]!;
  expect(text.attributes.map(([key]) => key)).toEqual(["transform", "inkscape:label"]);
});

test("rounds a text chip by the corner style's radius at the label scale", () => {
  const settings = { ...plain, radii: { rounded: 20 } };
  const [document] = generateLabels(design, settings, small(["brand"]), font, background);
  const chip = find(indexLayer(document!.tree), "chip")!;
  expect(attribute(chip, "rx")).toBe("2");
});

test("guides a text label with its scaled text line", () => {
  const [document] = generateLabels(design, plain, small(["brand"]), font, background);
  const template = document!.tree.children[2]!;
  const guide = template.children.find((child) => attribute(child, "inkscape:label") === "web-label")!;
  expect(attribute(guide, "style")).toBe("stroke-width: 0.5");
  expect(template.children.at(-1)!.attributes.at(-1)).toEqual(["inkscape:label", "border"]);
});

test("draws a label below the text and leaves the corner style's QR radii at 0 when not set", () => {
  const settings: LabeledSettings = {
    ...email,
    labels: [{ text: "Email", extent: "whole", side: "bottom", qr: "mailto:{whole}" }],
    radii: { sharp: 0 },
  };
  const [document] = generateLabels(design, settings, phrase(address), font, background);
  const box = find(indexLayer(document!.tree), "box")!;
  expect(attribute(box, "rx")).toBe("0");
  expect(Number(attribute(box, "y"))).toBeGreaterThan(32);
});

test("refuses labels it cannot place", () => {
  const label = (change: object) => ({ ...plain, labels: [{ ...plain.labels[0]!, ...change }] });
  expect(() => generateLabels(design, label({ side: "left" }), small(["brand"]), font, background)).toThrow(
    "unknown label side `left`",
  );
  expect(() => generateLabels(design, label({ extent: "middle" }), small(["brand"]), font, background)).toThrow(
    "unknown label extent `middle`",
  );
  const noDomain = { ...small(["brand"]), text: "abc" };
  expect(() => generateLabels(design, plain, noDomain, font, background)).toThrow("`abc` has no `@` for a domain");
  const spaced = { ...small(["brand"]), text: "a @b" };
  expect(() => generateLabels(design, plain, spaced, font, background)).toThrow(
    "`a @b` is not one glyph per character",
  );
  expect(() => generateLabels(design, label({ qr: "{whole}" }), small(["brand"]), font, background)).toThrow(
    "a label QR needs `qr`",
  );
});
