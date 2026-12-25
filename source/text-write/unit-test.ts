import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Layout } from "@sharadox/brand-generator-web-library/text-font/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import {
  applyCasing,
  characterFolder,
  characterLabel,
  placedGuides,
  placeText,
  textGuides,
  textLayerStyle,
  writeCharacter,
  writeText,
} from "@sharadox/brand-generator-web-library/text-write";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

const font = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const write = (nodes: ReturnType<typeof textGuides>) => nodes.map(writeXml).join("");
/** A layout of two glyphs, 10 and 4 wide, 2 apart. */
const layout = {
  glyphs: [
    { character: "a", path: "", bearing: 1, inkWidth: 10, position: 0 },
    { character: "b", path: "", bearing: 0.5, inkWidth: 4, position: 12 },
  ],
  width: 16,
} satisfies Layout;

test("puts a letter in its lowercase folder with its casing folder", () => {
  expect(characterFolder("S")).toEqual(["s", "uppercase"]);
  expect(characterFolder("h")).toEqual(["h", "lowercase"]);
  expect(characterFolder("É")).toEqual(["é", "uppercase"]);
});

test("puts a named character in its named folder without a casing folder", () => {
  expect(characterFolder(".")).toEqual(["full-stop", undefined]);
  expect(characterFolder("@")).toEqual(["at-sign", undefined]);
});

test("puts a digit in its own folder and names the ampersand, the middle dot and the plus sign", () => {
  expect(characterFolder("1")).toEqual(["1", undefined]);
  expect(characterFolder("&")).toEqual(["ampersand", undefined]);
  expect(characterFolder("·")).toEqual(["middle-dot", undefined]);
  expect(characterFolder("+")).toEqual(["plus-sign", undefined]);
  expect(characterLabel("·")).toBe("middle-dot");
});

test("names the solidus, the slash between a brand and its application", () => {
  expect(characterFolder("/")).toEqual(["solidus", undefined]);
  expect(characterLabel("/")).toBe("solidus");
});

test("refuses a character without a folder name", () => {
  expect(() => characterFolder("\\")).toThrow("the generator has no folder name for the character `\\`");
});

test("labels a character by itself or by its name", () => {
  expect(characterLabel("S")).toBe("S");
  expect(characterLabel("@")).toBe("at-sign");
});

test("styles a text layer with its font trio and palette, without stroke", () => {
  expect(textLayerStyle(design, "monospace", "interactive", "brand")).toEqual([
    ["font-family", "Geist Mono"],
    ["font-weight", "500"],
    ["font-size", "22px"],
    ["fill", "{brand}"],
    ["stroke", "none"],
    ["stroke-width", "0"],
  ]);
});

test("styles a text layer of an italic typeface with its font style after its family", () => {
  const italic = new BrandDesign(
    readConfiguration({
      ...design.configuration,
      typefaces: [...design.configuration.typefaces, { name: "serif", family: "Serif", file: "x", style: "italic" }],
    }),
  );
  expect(textLayerStyle(italic, "serif", "text", "foreground").slice(0, 3)).toEqual([
    ["font-family", "Serif"],
    ["font-style", "italic"],
    ["font-weight", "400"],
  ]);
});

test("guides a text line with its down, center and up lines and its border", () => {
  expect(write(textGuides(98.406))).toBe(
    `<g inkscape:label="line">
	<g inkscape:label="horizontal-down">
		<line x1="0" y1="24" x2="98.406" y2="24" style="display: none" inkscape:label="index" />
		<path d="M 0 24 L 98.406 24" inkscape:label="index" />
	</g>
	<g inkscape:label="horizontal-center">
		<line x1="0" y1="16" x2="98.406" y2="16" style="display: none" inkscape:label="index" />
		<path d="M 0 16 L 98.406 16" inkscape:label="index" />
	</g>
	<g inkscape:label="horizontal-up">
		<line x1="0" y1="8" x2="98.406" y2="8" style="display: none" inkscape:label="index" />
		<path d="M 0 8 L 98.406 8" inkscape:label="index" />
	</g>
</g>
<rect x="0" y="0" width="98.406" height="32" rx="0" ry="0" inkscape:label="border" />
`,
  );
});

test("places a horizontal text as shaped, on one 32 high line", () => {
  const expected = {
    at: [
      [0, 0],
      [12, 0],
    ],
    width: 16,
    height: 32,
    stacked: false,
  };
  expect(placeText(layout, "left-to-right", false)).toEqual(expected);
  expect(placeText(layout, "left-to-right", true)).toEqual(expected);
  expect(placeText(layout, "right-to-left", false)).toEqual(expected);
});

test("mirrors a reversed right-to-left text", () => {
  expect(placeText(layout, "right-to-left", true).at).toEqual([
    [6, 0],
    [0, 0],
  ]);
});

test("stacks a vertical text's upright letters in a 32 wide column, one every 22", () => {
  const expected = {
    at: [
      [11, 0],
      [14, 22],
    ],
    width: 32,
    height: 54,
    stacked: true,
  };
  expect(placeText(layout, "top-to-bottom", false)).toEqual(expected);
  expect(placeText(layout, "top-to-bottom", true)).toEqual(expected);
  expect(placeText(layout, "bottom-to-top", false)).toEqual(expected);
});

test("puts a reversed bottom-to-top text's first letter at the bottom", () => {
  expect(placeText(layout, "bottom-to-top", true).at).toEqual([
    [11, 22],
    [14, 0],
  ]);
});

test("gives an empty vertical text one line", () => {
  expect(placeText({ glyphs: [], width: 0 }, "top-to-bottom", false).height).toBe(32);
});

test("refuses an unknown text direction", () => {
  expect(() => placeText(layout, "diagonal", false)).toThrow("unknown text direction `diagonal`");
});

test("guides a horizontal placement as a text line", () => {
  expect(placedGuides(placeText(layout, "left-to-right", false))).toEqual(textGuides(16));
});

test("guides a stacked placement with its center line and border", () => {
  expect(write(placedGuides(placeText(layout, "top-to-bottom", false)))).toBe(
    `<g inkscape:label="column">
	<g inkscape:label="vertical-center">
		<line x1="16" y1="0" x2="16" y2="54" style="display: none" inkscape:label="index" />
		<path d="M 16 0 L 16 54" inkscape:label="index" />
	</g>
</g>
<rect x="0" y="0" width="32" height="54" rx="0" ry="0" inkscape:label="border" />
`,
  );
});

test("writes a character as its hidden outline and its text moved left by its side bearing", () => {
  const { nodes, width } = writeCharacter(font, "@");
  const [glyph] = font.layout("@").glyphs;
  expect(width).toBe(glyph!.inkWidth);
  expect(nodes).toEqual([
    element("path", [
      ["d", glyph!.path],
      ["style", "display: none"],
      ["inkscape:label", "at-sign"],
    ]),
    element(
      "text",
      [
        ["x", writeNumber(-glyph!.bearing)],
        ["y", "24"],
        ["inkscape:label", "at-sign"],
      ],
      [],
      "@",
    ),
  ]);
});

test("refuses to write a character that is not exactly one glyph", () => {
  expect(() => writeCharacter(font, "ab")).toThrow("`ab` is not exactly one glyph");
  expect(() => writeCharacter(font, " ")).toThrow("` ` is not exactly one glyph");
});

test("writes a shaped text as the committed name: hidden letters last to first, then the editable text", () => {
  const text = font.layout("Sharadox");
  const [letters, editable] = writeText(font, text, placeText(text, "left-to-right", false), "Sharadox", "name");
  expect(letters!.attributes).toEqual([
    ["style", "display: none"],
    ["inkscape:label", "name"],
  ]);
  expect(letters!.children.map(({ attributes }) => attributes)).toEqual([
    [
      ["transform", "translate(86.614 0)"],
      ["inkscape:label", "x"],
    ],
    [
      ["transform", "translate(74.492 0)"],
      ["inkscape:label", "o"],
    ],
    [
      ["transform", "translate(61.05 0)"],
      ["inkscape:label", "d"],
    ],
    [
      ["transform", "translate(48.466 0)"],
      ["inkscape:label", "a"],
    ],
    [
      ["transform", "translate(40.942 0)"],
      ["inkscape:label", "r"],
    ],
    [
      ["transform", "translate(27.544 0)"],
      ["inkscape:label", "a"],
    ],
    [
      ["transform", "translate(15.268 0)"],
      ["inkscape:label", "h"],
    ],
    [["inkscape:label", "S"]],
  ]);
  expect(writeXml(editable!)).toBe('<text x="-1.166" y="24" inkscape:label="name">Sharadox</text>\n');
});

test("writes a text that is not placed as shaped with a position per character", () => {
  const text = font.layout("Hi");
  const [letters, editable] = writeText(font, text, placeText(text, "top-to-bottom", false), "Hi", "name");
  expect(letters!.children[0]!.attributes[0]![1]).toMatch(/^translate\([\d.]+ 22\)$/);
  expect(editable!.attributes.map(([key]) => key)).toEqual(["x", "y", "inkscape:label"]);
  expect(editable!.attributes[0]![1].split(" ")).toHaveLength(2);
  expect(editable!.attributes[1]![1]).toBe("24 46");
});

test("writes a text's letters in its own coordinates when baked, and its letter spacing on the editable text", () => {
  const text = font.layout("Hi", 0.5);
  const [letters, editable] = writeText(font, text, placeText(text, "left-to-right", false), "Hi", "word", {
    baked: true,
    letterSpacing: 0.5,
  });
  const [i, h] = letters!.children;
  expect(i!.attributes).toEqual([["inkscape:label", "i"]]);
  expect(h!.attributes).toEqual([["inkscape:label", "H"]]);
  const shift = text.glyphs[1]!.position;
  const alone = writeCharacter(font, "i").nodes[0]!.attributes[0]![1].split(" ");
  const baked = i!.children[0]!.attributes[0]![1].split(" ");
  expect(baked[0]).toBe("M");
  expect(Number(baked[1])).toBeCloseTo(Number(alone[1]) + shift, 9);
  expect(baked[2]).toBe(alone[2]);
  expect(baked.filter((part) => /[A-Z]/.test(part))).toEqual(alone.filter((part) => /[A-Z]/.test(part)));
  expect(editable!.attributes.slice(2)).toEqual([
    ["style", "letter-spacing: 11px"],
    ["inkscape:label", "word"],
  ]);
});

test("turns ligatures off on a text the font would join", () => {
  const text = font.layout("fi");
  const [, editable] = writeText(font, text, placeText(text, "left-to-right", false), "fi", "word");
  expect(editable!.attributes.slice(2)).toEqual([
    ["style", "font-variant-ligatures: none"],
    ["inkscape:label", "word"],
  ]);
});

test("refuses a text whose letter is drawn differently than alone", () => {
  const text = font.layout("S");
  const changed = { ...text, glyphs: [{ ...text.glyphs[0]!, inkWidth: text.glyphs[0]!.inkWidth + 1 }] };
  expect(() => writeText(font, changed, placeText(changed, "left-to-right", false), "S", "name")).toThrow(
    "`S` is drawn differently inside `S`",
  );
});

test("writes an input in each casing", () => {
  const value = "Technologies That Simplify the World";
  expect(applyCasing(value, "lowercase")).toBe("technologies that simplify the world");
  expect(applyCasing(value, "uppercase")).toBe("TECHNOLOGIES THAT SIMPLIFY THE WORLD");
  expect(applyCasing(value, "text")).toBe("Technologies that simplify the world.");
  expect(applyCasing(value, "emphasis")).toBe(value);
  expect(applyCasing("", "text")).toBe("");
});

test("refuses an unknown casing", () => {
  expect(() => applyCasing("Sharadox", "title")).toThrow("unknown casing `title`");
});
