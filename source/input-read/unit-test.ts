import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { findInput, readInput } from "@sharadox/brand-generator-web-library/input-read";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const INPUTS = join(process.cwd(), "source/input-read/test-fixture/input");

/** A small input drawing whose `index` layer has the given style. */
const drawing = (style: string, namedView = '<sodipodi:namedview pagecolor="#000000"/>') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" viewBox=" 0 0 64 48 ">${namedView}<g ${style} inkscape:label="index"><rect x="0"/></g><g inkscape:label="template"><circle r="1"/></g></svg>`;

test("finds the icon drawn in black and turns its colors into palette tokens, the asset's palette first", () => {
  const icon = findInput(design, INPUTS, "icon", "brand")!;
  expect([icon.width, icon.height]).toEqual([32, 32]);
  expect(icon.indexStyle).toEqual([
    ["fill", "{brand}"],
    ["fill-rule", "evenodd"],
    ["stroke", "none"],
    ["stroke-width", "0"],
  ]);
  expect(icon.index.map(({ name }) => name)).toEqual(["path"]);
  expect(icon.template.map(({ attributes }) => attributes)).toEqual([
    [["inkscape:label", "line"]],
    [["inkscape:label", "shape"]],
    [
      ["x", "0"],
      ["y", "0"],
      ["width", "32"],
      ["height", "32"],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", "border"],
    ],
  ]);
});

test("gives the editor's page and desk colors the page palette and the grid's colors the grid palette", () => {
  const { namedView } = findInput(design, INPUTS, "icon", "brand")!;
  const values = Object.fromEntries(namedView.attributes);
  expect([values.pagecolor, values["inkscape:deskcolor"], values.bordercolor]).toEqual([
    "{background}",
    "{background}",
    "#00ffff",
  ]);
  const grid = Object.fromEntries(namedView.children[0]!.attributes);
  expect([grid.color, grid.empcolor, grid.opacity]).toEqual(["{foreground}", "{foreground}", "0.15"]);
});

test("keeps a color outside the grid as it is", () => {
  const input = readInput(design, drawing("", '<sodipodi:namedview color="#ffffff"/>'), "brand", "black");
  expect(input.namedView).toEqual(element("sodipodi:namedview", [["color", "#ffffff"]]));
});

test("finds nothing when the asset has no input", () => {
  expect(findInput(design, INPUTS, "logotype", "brand")).toBeUndefined();
});

test("refuses an input drawn in two color styles", () => {
  expect(() => findInput(design, INPUTS, "double", "brand")).toThrow(
    "the `double` input exists in more than one color style; keep one",
  );
});

test("reads the size from the viewBox, and the index and template groups' children", () => {
  const input = readInput(design, drawing(""), "background");
  expect(input).toEqual({
    width: 64,
    height: 48,
    namedView: element("sodipodi:namedview", [["pagecolor", "{background}"]]),
    indexStyle: [],
    index: [element("rect", [["x", "0"]])],
    template: [element("circle", [["r", "1"]])],
  });
});

test("keeps a color of no palette, and drops display", () => {
  const input = readInput(design, drawing('style="display: inline; fill: #123456; stroke: #5e5e5e"'), "brand", "white");
  expect(input.indexStyle).toEqual([
    ["fill", "#123456"],
    ["stroke", "{middleground}"],
  ]);
});

test("turns every hex color of a built-in default into the palette's token", () => {
  const input = readInput(design, drawing('style="fill: #123456; stroke: none"'), "background");
  expect(input.indexStyle).toEqual([
    ["fill", "{background}"],
    ["stroke", "none"],
  ]);
});

test("refuses an input without a viewBox, editor settings, index or template group", () => {
  expect(() => readInput(design, "<svg/>", "brand")).toThrow("the input has no viewBox");
  expect(() => readInput(design, '<svg viewBox="0 0 1 1"/>', "brand")).toThrow("the input has no sodipodi:namedview");
  const named =
    '<svg xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 1 1"><sodipodi:namedview/>';
  expect(() => readInput(design, `${named}</svg>`, "brand")).toThrow("the input has no `index` group");
  expect(() => readInput(design, `${named}<g inkscape:label="index"/></svg>`, "brand")).toThrow(
    "the input has no `template` group",
  );
});
