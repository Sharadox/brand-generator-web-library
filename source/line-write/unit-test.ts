import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { specifyLines, writeLines } from "@sharadox/brand-generator-web-library/line-write";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";

const sharadox = JSON.parse(
  readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8"),
) as { colorStyles: object[]; typefaces: object[] };
const [black, white, inherit] = sharadox.colorStyles;
const stops = [
  { offset: 0, color: "#b88a34" },
  { offset: 1, color: "#e9cc84" },
];
const design = new BrandDesign(
  readConfiguration(
    mergeConfiguration(sharadox, {
      typefaces: [...sharadox.typefaces, { name: "italic", family: "Geist", file: "x", style: "italic" }],
      colorStyles: [
        mergeConfiguration(black, { gradients: { middleground: { angle: 115, stops } } }),
        mergeConfiguration(white, { gradients: { middleground: { angle: 115, stops } } }),
        inherit,
      ],
    }),
  ),
);
const geist = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
const font = () => geist;
const variant = { typeface: "sans-serif", weight: "emphasis", casing: "text", palette: "foreground" };
const settings = { name: "description", lineHeight: 22 } as PhraseSettings;
const lines = [
  { text: "Made by Hand", style: {} },
  { text: "Made for You", style: { typeface: "italic", palette: "middleground", gap: 2 } },
  { text: "Luis Pires", style: { casing: "uppercase", size: 0.5, letterSpacing: 0.3, lineHeight: 32, weight: "text" } },
];

test("resolves each line: its text in its casing, its own settings over the phrase's and the variant's", () => {
  expect(specifyLines(lines, settings, variant)).toEqual([
    {
      text: "Made by hand.",
      typeface: "sans-serif",
      weight: "emphasis",
      palette: "foreground",
      size: 1,
      letterSpacing: 0,
      lineHeight: 22,
      gap: 0,
    },
    {
      text: "Made for you.",
      typeface: "italic",
      weight: "emphasis",
      palette: "middleground",
      size: 1,
      letterSpacing: 0,
      lineHeight: 22,
      gap: 2,
    },
    {
      text: "LUIS PIRES",
      typeface: "sans-serif",
      weight: "text",
      palette: "foreground",
      size: 0.5,
      letterSpacing: 0.3,
      lineHeight: 32,
      gap: 0,
    },
  ]);
  expect(
    specifyLines([{ text: "A", style: {} }], { name: "a", letterSpacing: 0.1 } as PhraseSettings, variant)[0],
  ).toMatchObject({
    letterSpacing: 0.1,
    lineHeight: 32,
  });
});

test("stacks the lines from the first text box's top, each in its line height, with gaps, aligned to the start", () => {
  const drawn = writeLines(design, specifyLines(lines, settings, variant), variant, font, "description", "start");
  const [first, second, third] = drawn.index;
  const widths = specifyLines(lines, settings, variant).map(
    ({ text, letterSpacing, size }) => geist.layout(text, letterSpacing).width * size,
  );
  expect(drawn.width).toBeCloseTo(Math.max(...widths), 9);
  // Line pitch 22 (the font size), the second line 2 lower, the third line's 32-high box scaled by a half.
  expect(first!.attributes).toEqual([
    ["transform", "translate(0 0)"],
    ["inkscape:label", "line"],
  ]);
  expect(second!.attributes[0]).toEqual(["transform", "translate(0 24)"]);
  expect(third!.attributes[0]).toEqual(["transform", "translate(0 51) scale(0.5)"]);
  expect(drawn.height).toBe(67);
  expect(drawn.inset).toEqual([8, 4]);
  // The second line's own typeface and palette: the whole font trio, its font style, a gradient over its own box.
  const style = second!.attributes[1]![1];
  expect(style).toMatch(
    /^font-family: Geist; font-style: italic; font-weight: 600; font-size: 22px; fill: \{middleground 0 0 [\d.]+ 32\}$/,
  );
  // A gradient's letters are baked into the line's coordinates; the others keep a transform each.
  expect(writeXml(second!.children[0]!)).not.toContain("translate(");
  expect(writeXml(first!).match(/translate\(/g)!.length).toBeGreaterThan(1);
  expect(third!.attributes[1]).toEqual(["style", "font-family: Geist; font-weight: 400; font-size: 22px"]);
  expect(drawn.template.map(({ name }) => name)).toEqual(["g", "g", "g", "rect"]);
  expect(drawn.template[2]!.attributes).toEqual([
    ["transform", "translate(0 51) scale(0.5)"],
    ["style", "stroke-width: 0.1"],
    ["inkscape:label", "line"],
  ]);
});

test("centers or ends the lines, and writes a normal line of an italic phrase as normal", () => {
  const italic = { ...variant, typeface: "italic" };
  const specified = specifyLines(
    [lines[0]!, { text: "A", style: { typeface: "sans-serif", casing: "emphasis" } }],
    settings,
    italic,
  );
  const centered = writeLines(design, specified, italic, font, "description", "center");
  const width = geist.layout("A").width;
  expect(centered.index[1]!.attributes[0]![1]).toBe(`translate(${(centered.width - width) / 2} 22)`);
  expect(centered.index[1]!.attributes[1]).toEqual([
    "style",
    "font-family: Geist; font-style: normal; font-weight: 600; font-size: 22px",
  ]);
  const branded = writeLines(
    design,
    specifyLines([{ text: "A", style: { palette: "brand" } }], settings, variant),
    variant,
    font,
    "a",
    "start",
  );
  expect(branded.index[0]!.attributes[1]).toEqual(["style", "fill: {brand}"]);
  const ended = writeLines(design, specified, italic, font, "description", "end");
  expect(ended.index[1]!.attributes[0]![1]).toBe(`translate(${ended.width - width} 22)`);
});
