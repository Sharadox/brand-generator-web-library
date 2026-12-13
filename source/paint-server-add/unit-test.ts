import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { addPaintServers, gradientLine } from "@sharadox/brand-generator-web-library/paint-server-add";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const sharadox = JSON.parse(
  readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8"),
) as { colorStyles: object[] };
const [black, white, inherit] = sharadox.colorStyles;
const stops = [
  { offset: 0, color: "#8d6a2b" },
  { offset: 1, color: "#fff4cc", opacity: 0.5 },
];
const design = new BrandDesign(
  readConfiguration(
    mergeConfiguration(sharadox, {
      colorStyles: [
        mergeConfiguration(black, {
          gradients: { brand: { x1: 0, y1: 0, x2: 1, y2: 1, stops }, middleground: { angle: 90, stops } },
        }),
        mergeConfiguration(white, {
          gradients: { brand: { x1: 0, y1: 0, x2: 1, y2: 1, stops }, middleground: { angle: 90, stops } },
        }),
        mergeConfiguration(inherit, {}),
      ],
    }),
  ),
);
const plain = new BrandDesign(readConfiguration(sharadox));

const tree = (...children: ReturnType<typeof element>[]) =>
  element("svg", [["viewBox", "0 0 32 32"]], [element("sodipodi:namedview"), ...children]);

test("leaves a tree without gradients as it is, a box token becoming its palette's", () => {
  const plainTree = tree(element("g", [["style", "fill: {brand}; stroke: {middleground 0 0 10 32}"]]));
  expect(addPaintServers(plain, plainTree, "black")).toEqual(
    tree(element("g", [["style", "fill: {brand}; stroke: {middleground}"]])),
  );
  expect(
    addPaintServers(
      design,
      tree(
        element("path", [
          ["fill", "{foreground}"],
          ["d", "{unknown}"],
        ]),
      ),
      "black",
    ),
  ).toEqual(
    tree(
      element("path", [
        ["fill", "{foreground}"],
        ["d", "{unknown}"],
      ]),
    ),
  );
});

test("paints a gradient palette with a gradient in <defs> after the editor settings, its stops as stop tokens", () => {
  const painted = addPaintServers(design, tree(element("path", [["style", "fill: {brand}"]])), "black");
  expect(painted).toEqual(
    tree(
      element(
        "defs",
        [],
        [
          element(
            "linearGradient",
            [
              ["id", "brand-black"],
              ["x1", "0"],
              ["y1", "0"],
              ["x2", "1"],
              ["y2", "1"],
            ],
            [
              element("stop", [
                ["offset", "0"],
                ["stop-color", "{brand#0}"],
              ]),
              element("stop", [
                ["offset", "1"],
                ["stop-color", "{brand#1}"],
                ["stop-opacity", "0.5"],
              ]),
            ],
          ),
        ],
      ),
      element("path", [["style", "fill: url(#brand-black)"]]),
    ),
  );
  expect(painted.children[0]!.name).toBe("sodipodi:namedview");
  // Without editor settings (an index tree), the definitions come first; a pair is named after itself.
  const index = addPaintServers(design, element("svg", [], [element("path", [["fill", "{brand}"]])]), "inherit");
  expect(index.children[0]!.name).toBe("defs");
  expect(index.children[0]!.children[0]!.attributes[0]).toEqual(["id", "brand-inherit"]);
});

test("draws a gradient once however often it is used, and one per box, in the box's own coordinates", () => {
  const painted = addPaintServers(
    design,
    tree(
      element("path", [["fill", "{brand}"]]),
      element("path", [["fill", "{brand}"]]),
      element("rect", [["style", "fill: {brand 10 20 100 50}; stroke: {middleground 0 0 10 4}"]]),
    ),
    "black",
  );
  const gradients = painted.children[1]!.children;
  expect(gradients.map(({ attributes }) => attributes[0]![1])).toEqual([
    "brand-black",
    "brand-black-10-20-100-50",
    "middleground-black-0-0-10-4",
  ]);
  expect(gradients[1]!.attributes).toEqual([
    ["id", "brand-black-10-20-100-50"],
    ["gradientUnits", "userSpaceOnUse"],
    ["x1", "10"],
    ["y1", "20"],
    ["x2", "110"],
    ["y2", "70"],
  ]);
  expect(gradients[2]!.attributes.slice(2)).toEqual([
    ["x1", "0"],
    ["y1", "2"],
    ["x2", "10"],
    ["y2", "2"],
  ]);
  expect(painted.children.at(-1)!.attributes).toEqual([
    ["style", "fill: url(#brand-black-10-20-100-50); stroke: url(#middleground-black-0-0-10-4)"],
  ]);
});

test("refuses a gradient by angle where the painted box is not known", () => {
  expect(() => addPaintServers(design, tree(element("path", [["fill", "{middleground}"]])), "black")).toThrow(
    "the gradient of `middleground` is by angle: it needs the painted box",
  );
});

test("finds a CSS gradient line across a box: the angle's direction, long enough to reach every corner", () => {
  const line = (...parameters: Parameters<typeof gradientLine>) =>
    gradientLine(...parameters).map((value) => Number(value.toFixed(9)) + 0);
  expect(line({ angle: 90, stops }, [0, 0, 100, 50])).toEqual([0, 25, 100, 25]);
  expect(line({ angle: 180, stops }, [0, 0, 100, 50])).toEqual([50, 0, 50, 50]);
  expect(line({ angle: 45, stops }, [0, 0, 100, 100])).toEqual([0, 100, 100, 0]);
  expect(gradientLine({ x1: 0, y1: 0.5, x2: 1, y2: 0.5, stops }, [10, 0, 20, 4])).toEqual([10, 2, 30, 2]);
});
