import { expect, test } from "vitest";
import { applyCornerToArtwork, applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const SQUARE = "M 0 0 L 4 0 L 4 4 L 0 4 Z";

test("leaves the artwork as drawn in the sharp corner style", () => {
  const nodes = [element("path", [["d", SQUARE]])];
  expect(applyCornerToArtwork(nodes, 0)).toBe(nodes);
});

test("rounds every path of the artwork, nested ones too, and keeps the other attributes", () => {
  const nodes = [
    element(
      "g",
      [["inkscape:label", "group"]],
      [
        element("path", [
          ["d", SQUARE],
          ["inkscape:label", "icon"],
        ]),
      ],
    ),
  ];
  expect(applyCornerToArtwork(nodes, 2)).toEqual([
    element(
      "g",
      [["inkscape:label", "group"]],
      [
        element("path", [
          ["d", "M 2 0 A 2 2 0 0 1 4 2 A 2 2 0 0 1 2 4 A 2 2 0 0 1 0 2 A 2 2 0 0 1 2 0 Z"],
          ["inkscape:label", "icon"],
        ]),
      ],
    ),
  ]);
});

test("leaves the shapes as drawn in the sharp corner style", () => {
  const nodes = [element("rect", [["rx", "0"]])];
  expect(applyCornerToShapes(nodes, 0, 16.875)).toBe(nodes);
});

test("sets rx and ry of every rect but the border, nested ones too", () => {
  const rect = (label: string) =>
    element("rect", [
      ["x", "0"],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", label],
    ]);
  const nodes = [element("g", [["rx", "0"]], [rect("square"), element("circle", [["rx", "0"]])]), rect("border")];
  expect(applyCornerToShapes(nodes, 1, 16.875)).toEqual([
    element(
      "g",
      [["rx", "0"]],
      [
        element("rect", [
          ["x", "0"],
          ["rx", "16.875"],
          ["ry", "16.875"],
          ["inkscape:label", "square"],
        ]),
        element("circle", [["rx", "0"]]),
      ],
    ),
    rect("border"),
  ]);
});
