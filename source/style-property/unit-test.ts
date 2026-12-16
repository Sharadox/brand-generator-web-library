import { expect, test } from "vitest";
import { parseStyle, writeStyle } from "@sharadox/brand-generator-web-library/style-property";

test("joins and splits style properties in order", () => {
  expect(
    writeStyle([
      ["fill", "none"],
      ["stroke-width", "0.05"],
    ]),
  ).toBe("fill: none; stroke-width: 0.05");
  expect(parseStyle(" fill : none;stroke:#fff; ; junk")).toEqual([
    ["fill", "none"],
    ["stroke", "#fff"],
  ]);
});
