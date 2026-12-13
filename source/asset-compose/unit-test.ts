import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Backgrounds } from "@sharadox/brand-generator-web-library/configuration/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { findInput, readInput } from "@sharadox/brand-generator-web-library/input-read";
import { composeAsset, placed, selectCompositions, styled } from "@sharadox/brand-generator-web-library/asset-compose";
import { attributeOf, element } from "@sharadox/brand-generator-web-library/xml-node";

const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const background = readInput(
  design,
  readFileSync(join(process.cwd(), "source/background-generate/test-fixture/background.svg"), "utf8"),
  "background",
);
const icon: Layers = {
  ...findInput(design, join(process.cwd(), "source/input-read/test-fixture/input"), "icon", "brand")!,
  inset: [0, 0],
  guideStrokeWidth: "0.05",
};
/** A wide asset (60 × 10), with the given artwork. */
const wide = (index: Layers["index"]): Layers => ({ ...icon, width: 60, height: 10, index });
const labels = (nodes: Layers["template"]) => nodes.map((node) => attributeOf(node, "inkscape:label"));

test("selects no background when none is configured, or not for the logotype's direction", () => {
  expect(selectCompositions(design, undefined, "square", "black")).toEqual([]);
  const backgrounds: Backgrounds = {
    cornerStyles: ["square"],
    canvases: { "1x1": ["black"] },
    directions: ["left-to-right"],
  };
  expect(selectCompositions(design, backgrounds, undefined, "black", "top-to-bottom")).toEqual([]);
  expect(selectCompositions(design, backgrounds, undefined, "black", "left-to-right")).toEqual([["square", "1x1"]]);
});

test("selects every configured corner style and canvas in the color style, canvases in their order", () => {
  const { backgrounds } = design.configuration.icon;
  expect(selectCompositions(design, backgrounds, "rounded", "inherit")).toEqual([
    ["square", "padded"],
    ["square", "1x1"],
  ]);
  expect(selectCompositions(design, backgrounds, "rounded", "white")).toEqual([
    ["square", "padded"],
    ["square", "1x1"],
    ["square", "16x9"],
    ["square", "9x16"],
  ]);
});

test("selects the corner styles chosen for the asset's own corner style", () => {
  const backgrounds: Backgrounds = { cornerStyles: { rounded: ["square", "circle"] }, canvases: { padded: ["black"] } };
  expect(selectCompositions(design, backgrounds, "rounded", "black")).toEqual([
    ["square", "padded"],
    ["circle", "padded"],
  ]);
  expect(selectCompositions(design, backgrounds, "circle", "black")).toEqual([]);
  expect(() => selectCompositions(design, backgrounds, undefined, "black")).toThrow(
    "a per-corner selection needs a corner style",
  );
});

test("selects a canvas chosen for some directions only in those, or when no direction is given", () => {
  const backgrounds: Backgrounds = {
    cornerStyles: ["square"],
    canvases: { "1x1": { colorStyles: ["black"], directions: ["left-to-right"] }, "16x9": { colorStyles: ["black"] } },
  };
  expect(selectCompositions(design, backgrounds, undefined, "black", "top-to-bottom")).toEqual([["square", "16x9"]]);
  expect(selectCompositions(design, backgrounds, undefined, "black", "left-to-right")).toEqual([
    ["square", "1x1"],
    ["square", "16x9"],
  ]);
  expect(selectCompositions(design, backgrounds, undefined, "black")).toEqual([
    ["square", "1x1"],
    ["square", "16x9"],
  ]);
});

test("adds the icon to the background on a ratio canvas (the icon's add/background/1x1)", () => {
  const composed = composeAsset(design, icon, "icon", background, "1x1", "square");
  expect([composed.width, composed.height, composed.inset, composed.guideStrokeWidth]).toEqual([
    1080,
    1080,
    [0, 0],
    "calc(0.05 * 33.75)",
  ]);
  expect(composed.indexStyle).toBe(icon.indexStyle);
  expect(composed.namedView).toBe(icon.namedView);
  expect(composed.index).toEqual([
    element("rect", [
      ["x", "0"],
      ["y", "0"],
      ["width", "1080"],
      ["height", "1080"],
      ["rx", "0"],
      ["ry", "0"],
      ["style", "fill: {background}"],
      ["inkscape:label", "background"],
    ]),
    element("path", [
      ["d", attributeOf(icon.index[0]!, "d")!],
      ["transform", "translate(270 270) scale(16.875)"],
      ["inkscape:label", "icon"],
    ]),
  ]);
  expect(composed.template[0]).toEqual(
    element(
      "g",
      [
        ["transform", "translate(270 270) scale(16.875)"],
        ["style", "stroke-width: 0.05"],
        ["inkscape:label", "icon"],
      ],
      icon.template,
    ),
  );
  expect(labels(composed.template)).toEqual(["icon", "safe-area", "border"]);
});

test("adds an asset unscaled on the padded canvas, groups several elements and skips its inset", () => {
  const asset: Layers = { ...icon, height: 40, inset: [5, 3], index: [element("path", []), element("circle", [])] };
  const composed = composeAsset(design, asset, "name", background, "padded", "square");
  expect([composed.width, composed.height]).toEqual([64, 64]);
  expect(composed.index[1]).toEqual(
    element(
      "g",
      [
        ["transform", "translate(16 11)"],
        ["inkscape:label", "name"],
      ],
      asset.index,
    ),
  );
  expect(composed.template[0]!.attributes).toEqual([
    ["transform", "translate(16 11)"],
    ["inkscape:label", "name"],
  ]);
});

test("adds only the guides of an asset without artwork", () => {
  const composed = composeAsset(design, { ...icon, index: [] }, "icon", background, "1x1", "square");
  expect(composed.index).toEqual([]);
  expect(labels(composed.template)).toEqual(["icon", "safe-area", "border"]);
});

test("adds the safe area and the cut line before the border on a print canvas", () => {
  const composed = composeAsset(design, wide([element("path", [])]), "name", background, "business-card", "square");
  expect([composed.width, composed.height]).toEqual([89, 59]);
  expect(composed.template.slice(1)).toEqual([
    element("rect", [
      ["x", "4"],
      ["y", "4"],
      ["width", "81"],
      ["height", "51"],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", "safe"],
    ]),
    element("rect", [
      ["x", "2"],
      ["y", "2"],
      ["width", "85"],
      ["height", "55"],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", "trim"],
    ]),
    element("rect", [
      ["x", "0"],
      ["y", "0"],
      ["width", "89"],
      ["height", "59"],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", "border"],
    ]),
  ]);
});

test("adds the safe area and the cut line last when the background has no border", () => {
  const plain = { ...background, template: [] };
  const composed = composeAsset(design, wide([element("path", [])]), "name", plain, "business-card", "square");
  expect(labels(composed.template)).toEqual(["name", "safe", "trim"]);
});

test("refuses an asset outside a print canvas's safe area", () => {
  expect(() => composeAsset(design, icon, "icon", background, "business-card", "square")).toThrow(
    "the icon is outside the safe area of `business-card`",
  );
});

test("makes translucent colors opaque on a print canvas with the translucent palette", () => {
  const artwork = [
    element(
      "g",
      [["style", "fill: {foreground}; fill-opacity: 0.15; stroke-opacity: 0.5"]],
      [
        element("path", [
          ["d", "M 0 0"],
          ["style", "stroke: {foreground}; stroke-opacity: 0.15"],
        ]),
        element("path", []),
      ],
    ),
  ];
  const [, group] = composeAsset(design, wide(artwork), "name", background, "business-card", "square").index;
  expect(group).toEqual(
    element(
      "g",
      [
        ["transform", "translate(14.5 24.5)"],
        ["style", "fill: {middleground}; stroke: {middleground}"],
      ],
      [
        element("path", [
          ["d", "M 0 0"],
          ["style", "stroke: {middleground}"],
        ]),
        element("path", []),
      ],
    ),
  );
});

test("refuses opacity on a print canvas", () => {
  expect(() =>
    composeAsset(
      design,
      wide([element("path", [["style", "opacity: 0.5"]])]),
      "name",
      background,
      "business-card",
      "square",
    ),
  ).toThrow("print has no transparency: `opacity` is not supported");
});

test("places the transform after the geometry, before the style or the first prefixed attribute", () => {
  expect(placed(element("path", [["d", "M 0 0"]]), "scale(2)").attributes).toEqual([
    ["d", "M 0 0"],
    ["transform", "scale(2)"],
  ]);
  expect(
    placed(
      element("path", [
        ["d", "M 0 0"],
        ["style", "fill: none"],
        ["inkscape:label", "icon"],
      ]),
      "scale(2)",
    ).attributes,
  ).toEqual([
    ["d", "M 0 0"],
    ["transform", "scale(2)"],
    ["style", "fill: none"],
    ["inkscape:label", "icon"],
  ]);
});

test("adds style properties to the style, before the first prefixed attribute, or at the end", () => {
  const node = element("rect", [["x", "0"]]);
  expect(styled(node, [])).toBe(node);
  expect(styled(node, [["fill", "none"]]).attributes).toEqual([
    ["x", "0"],
    ["style", "fill: none"],
  ]);
  expect(
    styled(
      element("rect", [
        ["style", "stroke: none"],
        ["inkscape:label", "a"],
      ]),
      [["fill", "none"]],
    ).attributes,
  ).toEqual([
    ["style", "stroke: none; fill: none"],
    ["inkscape:label", "a"],
  ]);
  expect(
    styled(
      element("rect", [
        ["x", "0"],
        ["inkscape:label", "a"],
        ["sodipodi:role", "b"],
      ]),
      [["fill", "none"]],
    ).attributes,
  ).toEqual([
    ["x", "0"],
    ["style", "fill: none"],
    ["inkscape:label", "a"],
    ["sodipodi:role", "b"],
  ]);
});

test("places an asset fitted by another size: scaled as that size would be, then centered, and refuses one too big", () => {
  const composed = composeAsset(
    design,
    { ...wide([element("path", [])]), fit: [32, 32] },
    "logotype",
    background,
    "1x1",
    "square",
  );
  expect(composed.index[1]!.attributes[0]).toEqual(["transform", "translate(33.75 455.625) scale(16.875)"]);
  const padded = composeAsset(
    design,
    { ...wide([element("path", [])]), fit: [32, 32] },
    "logotype",
    background,
    "padded",
    "square",
  );
  expect(padded.index[1]!.attributes[0]).toEqual(["transform", "translate(16 16)"]);
  expect(() =>
    composeAsset(design, { ...icon, width: 100, fit: [32, 32] }, "logotype", background, "1x1", "square"),
  ).toThrow("the logotype does not fit on `1x1`");
});

test("adds an asset to a photographed background in its color style, the background's fill on the photo's group", () => {
  const photographed = new BrandDesign(
    readConfiguration(
      mergeConfiguration(design.configuration, {
        background: { photos: [{ colorStyle: "black", canvas: "1x1", file: "a.jpg" }] },
      }),
    ),
  );
  const withPhoto = { ...background, photos: new Map([["black 1x1", "data:image/jpeg;base64,AA=="]]) };
  const composed = composeAsset(photographed, icon, "icon", withPhoto, "1x1", "square", "black");
  expect(composed.index.map(({ name }) => name)).toEqual(["rect", "g", "path"]);
  expect(composed.index[1]!.attributes).toEqual([
    ["style", "fill: {background}"],
    ["inkscape:label", "photo"],
  ]);
  expect(composeAsset(photographed, icon, "icon", withPhoto, "1x1", "square", "white").index).toHaveLength(2);
});
