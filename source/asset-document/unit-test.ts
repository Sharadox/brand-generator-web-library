import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { VARIANTS, writeDocuments, writeSkeleton } from "@sharadox/brand-generator-web-library/asset-document";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const layers: Layers = {
  namedView: element("sodipodi:namedview", [["pagecolor", "{background}"]]),
  width: 1080,
  height: 1920,
  inset: [0, 0],
  indexStyle: [
    ["fill", "{brand}"],
    ["stroke", "none"],
  ],
  index: [element("path", [["d", "M 0 0"]])],
  guideStrokeWidth: "calc(0.05 * 33.75)",
  template: [element("rect", [["inkscape:label", "border"]])],
};
/** The style of the `index` layer and of the `template` group of a variant. */
const styles = (variant: readonly string[]) =>
  writeSkeleton(design, layers, variant)
    .children.slice(1)
    .map((group) => group.attributes[0]![1]);

test("names the three variants' folders", () => {
  expect(VARIANTS).toEqual([[], ["template"], ["add", "template"]]);
});

test("writes the root, the editor settings, the index layer and the locked template group", () => {
  expect(writeSkeleton(design, layers, ["add", "template"])).toEqual(
    element(
      "svg",
      [
        ["xmlns", "http://www.w3.org/2000/svg"],
        ["viewBox", "0 0 1080 1920"],
        ["xmlns:inkscape", "http://www.inkscape.org/namespaces/inkscape"],
        ["xmlns:sodipodi", "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"],
      ],
      [
        layers.namedView,
        element(
          "g",
          [
            ["style", "fill: {brand}; stroke: none"],
            ["inkscape:groupmode", "layer"],
            ["inkscape:label", "index"],
            ["inkscape:highlight-color", "{foreground}"],
          ],
          layers.index,
        ),
        element(
          "g",
          [
            ["style", "fill: none; stroke: #00ffff; stroke-width: calc(0.05 * 33.75)"],
            ["inkscape:label", "template"],
            ["inkscape:highlight-color", "#00ffff"],
            ["sodipodi:insensitive", "true"],
          ],
          layers.template,
        ),
      ],
    ),
  );
});

test("hides the guides in the artwork variant and the artwork in the template variant", () => {
  expect(styles([])).toEqual([
    "fill: {brand}; stroke: none",
    "display: none; fill: none; stroke: #00ffff; stroke-width: calc(0.05 * 33.75)",
  ]);
  expect(styles(["template"])).toEqual([
    "display: none; fill: {brand}; stroke: none",
    "fill: none; stroke: #00ffff; stroke-width: calc(0.05 * 33.75)",
  ]);
});

test("copies the layers, so a change to one document leaves the others as they are", () => {
  const tree = writeSkeleton(design, layers, []);
  expect(tree.children[0]).not.toBe(layers.namedView);
  expect(tree.children[1]!.children[0]).not.toBe(layers.index[0]);
  expect(tree.children[2]!.children[0]).not.toBe(layers.template[0]);
});

test("writes the three variant documents of a folder", () => {
  const exports = { png: true, sizes: [16] };
  const documents = writeDocuments(design, ["icon", "square", "black", "brand"], "black", layers, exports);
  expect(documents.map(({ folder }) => folder.join("/"))).toEqual([
    "icon/square/black/brand",
    "icon/square/black/brand/template",
    "icon/square/black/brand/add/template",
  ]);
  expect(documents[1]).toEqual({
    folder: ["icon", "square", "black", "brand", "template"],
    style: "black",
    tree: writeSkeleton(design, layers, ["template"]),
    width: 1080,
    height: 1920,
    exports,
  });
});
