import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { findInput } from "@sharadox/brand-generator-web-library/input-read";
import { writeSkeleton } from "@sharadox/brand-generator-web-library/asset-document";
import { convertProduction } from "@sharadox/brand-generator-web-library/production-convert";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const icon = findInput(design, join(process.cwd(), "source/input-read/test-fixture/input"), "icon", "brand")!;
const layers: Layers = { ...icon, inset: [0, 0], guideStrokeWidth: "0.05" };
const D =
  "M 0 0 L 32 0 L 32 2.828125 L 17.55078125 14.72265625 L 32 29.171875 L 32 32 L 0 32 L 0 29.171875 L 14.44921875 17.27734375 L 0 2.828125 Z M 6.828125 4 L 25.87890625 4 L 17.27734375 14.44921875 Z M 14.72265625 17.55078125 L 25.171875 28 L 6.12109375 28 Z";
const ROOT: [string, string][] = [
  ["xmlns", "http://www.w3.org/2000/svg"],
  ["viewBox", "0 0 32 32"],
];
/** A document root holding the given children. */
const svg = (...children: XmlNode[]) => element("svg", ROOT, children);
/** The guide line of the icon's horizontal center. */
const CENTER = element("line", [
  ["x1", "0"],
  ["y1", "16"],
  ["x2", "32"],
  ["y2", "16"],
]);

test("writes a lone artwork layer on the root and its colors as rgb() (the icon's index.svg)", () => {
  expect(convertProduction(design, writeSkeleton(design, layers, []), "black")).toEqual(
    element(
      "svg",
      [...ROOT, ["fill", "rgb(255 255 255)"], ["fill-rule", "evenodd"], ["stroke", "none"], ["stroke-width", "0"]],
      [element("path", [["d", D]])],
    ),
  );
});

test("puts a light/dark color style's colors in a <style>, light by default (the inherit index.svg)", () => {
  const root = convertProduction(design, writeSkeleton(design, layers, []), "inherit");
  expect(root.attributes).toEqual([...ROOT, ["fill-rule", "evenodd"], ["stroke", "none"], ["stroke-width", "0"]]);
  expect(root.children).toEqual([
    element(
      "style",
      [],
      [],
      "\n:root { fill: rgb(0 0 0); }\n\n@media (prefers-color-scheme: dark) {\n\t:root { fill: rgb(255 255 255); }\n}\n",
    ),
    element("path", [["d", D]]),
  ]);
});

test("keeps both groups when both are shown, the lone artwork element taking its group's attributes", () => {
  const root = convertProduction(design, writeSkeleton(design, layers, ["add", "template"]), "white");
  expect(root.attributes).toEqual(ROOT);
  expect(root.children[0]).toEqual(
    element("path", [
      ["d", D],
      ["fill", "rgb(0 0 0)"],
      ["fill-rule", "evenodd"],
      ["stroke", "none"],
      ["stroke-width", "0"],
    ]),
  );
  const template = root.children[1]!;
  expect(template.attributes).toEqual([
    ["fill", "none"],
    ["stroke", "rgb(0 255 255)"],
    ["stroke-width", "0.05"],
  ]);
  expect(template.children.map(({ name }) => name)).toEqual(["g", "g", "rect"]);
});

test("turns each guide's hidden line and path into the line, and unwraps the groups of one child", () => {
  const root = convertProduction(design, writeSkeleton(design, layers, ["template"]), "black");
  expect(root.attributes).toEqual([...ROOT, ["fill", "none"], ["stroke", "rgb(0 255 255)"], ["stroke-width", "0.05"]]);
  const [line] = root.children;
  expect(line!.children.map(({ name }) => name)).toEqual(["g", "line", "line"]);
  expect(line!.children[1]).toEqual(CENTER);
  expect(line!.children[0]!.children[0]!.children).toEqual([
    element("line", [
      ["x1", "0"],
      ["y1", "9.372583"],
      ["x2", "32"],
      ["y2", "22.627417"],
    ]),
    element("line", [
      ["x1", "0"],
      ["y1", "22.627417"],
      ["x2", "32"],
      ["y2", "9.372583"],
    ]),
  ]);
});

test("keeps a path and a line that are not the same guide", () => {
  const children = [
    element("line", [
      ["x1", "0"],
      ["style", "display: none"],
    ]),
    element("line", [
      ["x1", "0"],
      ["y1", "0"],
      ["x2", "1"],
      ["y2", "1"],
    ]),
    element("path", [["d", "M 0 0 L 2 2"]]),
    element("path", []),
  ];
  expect(convertProduction(design, svg(element("g", [["id", "a"]], children)), "black").children).toEqual([
    children[1],
    children[2],
    children[3],
  ]);
});

test("replaces a text with its hidden outlines, and drops font properties", () => {
  const tree = svg(
    element(
      "g",
      [["style", "font-family: Geist; font-size: 12; fill: #ffffff"]],
      [
        element("text", [["style", "font-weight: 600"]], [], "Sharadox"),
        element("path", [
          ["d", "M 0 0"],
          ["style", "display: none; stroke: none"],
        ]),
        element("path", [
          ["d", "M 1 1"],
          ["style", "display: none"],
        ]),
      ],
    ),
  );
  expect(convertProduction(design, tree, "black")).toEqual(
    element(
      "svg",
      [...ROOT, ["fill", "rgb(255 255 255)"]],
      [
        element("path", [
          ["d", "M 0 0"],
          ["stroke", "none"],
        ]),
        element("path", [["d", "M 1 1"]]),
      ],
    ),
  );
});

test("drops the editor settings, Inkscape and Sodipodi attributes, hidden elements and empty groups", () => {
  const tree = element(
    "svg",
    [...ROOT, ["xmlns:inkscape", "http://www.inkscape.org/namespaces/inkscape"]],
    [
      element("sodipodi:namedview", [["pagecolor", "{background}"]]),
      element("g", [["style", "display: none"]], [element("path", [["d", "M 0 0"]])]),
      element("g", [["inkscape:label", "template"]], []),
      element(
        "g",
        [["inkscape:label", "index"]],
        [
          element("path", [
            ["d", "M 1 1"],
            ["sodipodi:nodetypes", "cc"],
          ]),
          element("rect", [["style", "display: none"]]),
          element("desc", [], [], "kept"),
        ],
      ),
    ],
  );
  expect(convertProduction(design, tree, "black")).toEqual(
    svg(element("path", [["d", "M 1 1"]]), element("desc", [], [], "kept")),
  );
});

test("merges a group of one child into it: geometry, both transforms, presentation in order, then the rest", () => {
  const tree = svg(
    element("g", [["id", "artwork"]], [element("path", [])]),
    element(
      "g",
      [
        ["transform", "translate(1 1)"],
        ["style", "stroke: none; fill: #000000"],
        ["id", "group"],
        ["opacity", "0.5"],
      ],
      [
        element("path", [
          ["style", "fill: #ffffff"],
          ["transform", "scale(2)"],
          ["d", "M 0 0"],
          ["id", "child"],
        ]),
      ],
    ),
  );
  expect(convertProduction(design, tree, "black").children[1]).toEqual(
    element("path", [
      ["d", "M 0 0"],
      ["id", "child"],
      ["transform", "translate(1 1) scale(2)"],
      ["fill", "rgb(255 255 255)"],
      ["stroke", "none"],
      ["opacity", "0.5"],
    ]),
  );
});

test("evaluates calc() products and keeps any other value", () => {
  const tree = svg(
    element(
      "g",
      [["style", "stroke-width: calc(0.05 * 33.75); stroke: calc(a * 2); fill: none; opacity: calc(1"]],
      [element("path", []), element("path", [])],
    ),
  );
  expect(convertProduction(design, tree, "black").attributes).toEqual([
    ...ROOT,
    ["stroke-width", "1.6875"],
    ["stroke", "calc(a * 2)"],
    ["fill", "none"],
    ["opacity", "calc(1"],
  ]);
});

test("selects an element by its type and position when it needs its own color", () => {
  const tree = svg(
    element(
      "g",
      [["style", "fill: {foreground}"]],
      [
        element("rect", [["style", "fill: {background}; stroke: {middleground}"]]),
        element("path", [["style", "fill: {brand}"]]),
        element("path", []),
        element("path", [["style", "fill: {middleground}"]]),
      ],
    ),
    element("g", [["id", "template"]], [element("line", []), element("line", [])]),
  );
  const root = convertProduction(design, tree, "inherit");
  expect(root.children[0]).toEqual(
    element(
      "style",
      [],
      [],
      [
        "",
        ":root > g:first-of-type { fill: rgb(0 0 0); }",
        "",
        ":root > g:first-of-type > rect { fill: rgb(255 255 255); stroke: rgb(94 94 94); }",
        "",
        ":root > g:first-of-type > path:first-of-type { fill: rgb(0 0 0); }",
        "",
        ":root > g:first-of-type > path:nth-of-type(3) { fill: rgb(94 94 94); }",
        "",
        "@media (prefers-color-scheme: dark) {",
        "\t:root > g:first-of-type { fill: rgb(255 255 255); }",
        "",
        "\t:root > g:first-of-type > rect { fill: rgb(0 0 0); stroke: rgb(161 161 161); }",
        "",
        "\t:root > g:first-of-type > path:first-of-type { fill: rgb(255 255 255); }",
        "",
        "\t:root > g:first-of-type > path:nth-of-type(3) { fill: rgb(161 161 161); }",
        "}",
        "",
      ].join("\n"),
    ),
  );
  expect(root.children[1]!.attributes).toEqual([]);
  expect(root.children[1]!.children[0]!.attributes).toEqual([]);
});

test("keeps the paint servers' <defs> first, lifting a lone artwork layer past it; stop colors follow the system", () => {
  const gradient = element(
    "linearGradient",
    [["id", "brand-inherit"]],
    [
      element("stop", [
        ["offset", "0"],
        ["stop-color", "{brand}"],
      ]),
      element("stop", [
        ["offset", "1"],
        ["stop-color", "{foreground}"],
      ]),
    ],
  );
  const tree = element("svg", ROOT, [
    element("defs", [], [gradient]),
    element(
      "g",
      [
        ["style", "fill: url(#brand-inherit)"],
        ["inkscape:label", "index"],
      ],
      [element("path", [["d", "M 0 0"]])],
    ),
  ]);
  const converted = convertProduction(design, tree, "inherit");
  expect(converted.attributes.at(-1)).toEqual(["fill", "url(#brand-inherit)"]);
  expect(converted.children.map(({ name }) => name)).toEqual(["style", "defs", "path"]);
  expect(converted.children[0]!.text).toContain(
    ":root > defs > linearGradient > stop:first-of-type { stop-color: rgb(0 0 0); }",
  );
  expect(converted.children[0]!.text).toContain(
    ":root > defs > linearGradient > stop:nth-of-type(2) { stop-color: rgb(255 255 255); }",
  );
});
