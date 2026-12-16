import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { readInput } from "@sharadox/brand-generator-web-library/input-read";
import {
  compositionFolder,
  generateBackground,
  placeBackground,
} from "@sharadox/brand-generator-web-library/background-generate";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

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
/** A rect from its position, size and label. */
const rect = (x: number, y: number, width: number, height: number, radius: number, label: string) =>
  element("rect", [
    ["x", String(x)],
    ["y", String(y)],
    ["width", String(width)],
    ["height", String(height)],
    ["rx", String(radius)],
    ["ry", String(radius)],
    ["inkscape:label", label],
  ]);
/** The background input with other `index` children. */
const drawn = (...index: Input["index"]): Input => ({ ...background, index });

test("fits the background to a square canvas, the circle keeping its share and the corners scaled", () => {
  expect(placeBackground(design, background, "1x1", "rounded", 32, 32)).toEqual({
    namedView: background.namedView,
    width: 1080,
    height: 1080,
    inset: [0, 0],
    indexStyle: [
      ["fill", "{background}"],
      ["stroke", "none"],
      ["stroke-width", "0"],
    ],
    index: [rect(0, 0, 1080, 1080, 16.875, "background")],
    guideStrokeWidth: "calc(0.05 * 33.75)",
    template: [
      element("circle", [
        ["cx", "540"],
        ["cy", "540"],
        ["r", "405"],
        ["inkscape:label", "safe-area"],
      ]),
      rect(0, 0, 1080, 1080, 0, "border"),
    ],
  });
});

test("fits the background around a padded asset, without the circle on a canvas that is not square", () => {
  const placed = placeBackground(design, background, "padded", "circle", 32, 10);
  expect([placed.width, placed.height, placed.guideStrokeWidth]).toEqual([64, 42, "0.05"]);
  expect(placed.index).toEqual([rect(0, 0, 64, 42, 2, "background")]);
  expect(placed.template).toEqual([rect(0, 0, 64, 42, 0, "border")]);
});

test("refuses an element it cannot fit to a canvas", () => {
  const place = (input: Input) => () => placeBackground(design, input, "1x1", "square", 32, 32);
  expect(place(drawn(element("rect", [])))).toThrow("the background input `rect` has no `x`");
  expect(place(drawn(element("rect", [["x", "a"]])))).toThrow("the background input `rect` has no `x`");
  expect(place(drawn(rect(0, 0, 32, 64, 0, "part")))).toThrow(
    "the generator cannot fit the background input `rect` to a canvas",
  );
  expect(
    place(
      drawn(
        element("circle", [
          ["cx", "32"],
          ["cy", "16"],
        ]),
      ),
    ),
  ).toThrow("the generator cannot fit the background input `circle` to a canvas");
  expect(place({ ...drawn(element("circle", [["cx", "32"]])), height: 32 })).toThrow(
    "the generator cannot fit the background input `circle` to a canvas",
  );
  expect(place(drawn(element("path", [["d", "M 0 0"]])))).toThrow(
    "the generator cannot fit the background input `path` to a canvas",
  );
});

test("generates the background in each configured corner style, color style and canvas", () => {
  const documents = generateBackground(design, background);
  expect(documents.map(({ folder }) => folder.join("/"))).toEqual(
    ["black", "white"].flatMap((style) =>
      ["", "1x1/", "16x9/", "9x16/"].flatMap((canvas) =>
        ["", "/template", "/add/template"].map((variant) => `background/${canvas}square/${style}/background${variant}`),
      ),
    ),
  );
  expect(documents[3]).toMatchObject({ style: "black", width: 1080, height: 1080, exports: { png: true } });
  expect(documents[0]).toMatchObject({ style: "black", width: 64, height: 64 });
});

test("names the folder of an asset added to the background", () => {
  const icon = ["icon", "square", "black", "brand"];
  expect(compositionFolder(design, icon, "1x1", "square", "black")).toEqual([
    ...icon,
    "add",
    "background",
    "1x1",
    "square",
    "black",
    "background",
  ]);
  expect(compositionFolder(design, icon, "padded", "rounded", "white")).toEqual([
    ...icon,
    "add",
    "background",
    "rounded",
    "white",
    "background",
  ]);
});

/** Sharadox with photos on 1x1 (a shade and a line over it) and on a rounded 768x432, in black. */
const photographed = new BrandDesign(
  readConfiguration(
    mergeConfiguration(design.configuration, {
      canvases: [...design.configuration.canvases, { name: "768x432", width: 768, height: 432, radius: 36 }],
      background: {
        canvases: ["padded", "1x1", "768x432"],
        photos: [
          {
            colorStyle: "black",
            canvas: "1x1",
            file: "a.jpg",
            overlays: [
              { palette: "background", opacity: 0.3 },
              { palette: "brand", y: 1078, height: 2 },
            ],
          },
          { colorStyle: "black", canvas: "768x432", file: "b.jpg" },
        ],
      },
    }),
  ),
);
const withPhotos: Input = {
  ...background,
  photos: new Map([
    ["black 1x1", "data:image/jpeg;base64,AA=="],
    ["black 768x432", "data:image/jpeg;base64,BB=="],
  ]),
};
const image = (width: number, height: number, href: string) =>
  element("image", [
    ["x", "0"],
    ["y", "0"],
    ["width", String(width)],
    ["height", String(height)],
    ["preserveAspectRatio", "xMidYMid slice"],
    ["href", href],
    ["inkscape:label", "photo"],
  ]);

test("puts a color style's photo over the flat background, under its overlays, each painting its own box", () => {
  const placed = placeBackground(photographed, withPhotos, "1x1", "square", 32, 32, "black");
  expect(placed.index).toEqual([
    rect(0, 0, 1080, 1080, 0, "background"),
    element(
      "g",
      [["inkscape:label", "photo"]],
      [
        image(1080, 1080, "data:image/jpeg;base64,AA=="),
        element("rect", [
          ["x", "0"],
          ["y", "0"],
          ["width", "1080"],
          ["height", "1080"],
          ["rx", "0"],
          ["ry", "0"],
          ["style", "fill: {background 0 0 1080 1080}; fill-opacity: 0.3"],
          ["inkscape:label", "overlay"],
        ]),
        element("rect", [
          ["x", "0"],
          ["y", "1078"],
          ["width", "1080"],
          ["height", "2"],
          ["rx", "0"],
          ["ry", "0"],
          ["style", "fill: {brand 0 1078 1080 2}"],
          ["inkscape:label", "overlay"],
        ]),
      ],
    ),
  ]);
  // No photo in another color style, without a color style, or on another canvas.
  expect(placeBackground(photographed, withPhotos, "1x1", "square", 32, 32, "white").index).toHaveLength(1);
  expect(placeBackground(photographed, withPhotos, "1x1", "square", 32, 32).index).toHaveLength(1);
  expect(placeBackground(photographed, withPhotos, "padded", "square", 32, 32, "black").index).toHaveLength(1);
});

test("rounds a canvas's corners, the photo clipped to them, transparent beyond", () => {
  const placed = placeBackground(photographed, withPhotos, "768x432", "square", 32, 32, "black");
  const clip = element(
    "clipPath",
    [["id", "corner-768x432"]],
    [
      element("rect", [
        ["x", "0"],
        ["y", "0"],
        ["width", "768"],
        ["height", "432"],
        ["rx", "36"],
        ["ry", "36"],
      ]),
    ],
  );
  expect(placed.index).toEqual([
    rect(0, 0, 768, 432, 36, "background"),
    element(
      "g",
      [
        ["clip-path", "url(#corner-768x432)"],
        ["inkscape:label", "photo"],
      ],
      [clip, image(768, 432, "data:image/jpeg;base64,BB==")],
    ),
  ]);
  expect(placeBackground(photographed, withPhotos, "768x432", "square", 32, 32, "white").index).toEqual([
    rect(0, 0, 768, 432, 36, "background"),
  ]);
});

test("refuses a configured photo it was not given", () => {
  expect(() => placeBackground(photographed, background, "1x1", "square", 32, 32, "black")).toThrow(
    "the photo of `1x1` in `black` was not read",
  );
});

test("generates the photographed backgrounds in their color styles", () => {
  const documents = generateBackground(photographed, withPhotos);
  const found = documents.find(({ folder }) => folder.join("/") === "background/1x1/square/black/background")!;
  expect(found.tree.children[1]!.children[1]!.name).toBe("g");
});
