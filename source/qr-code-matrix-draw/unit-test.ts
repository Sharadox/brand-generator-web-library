import { expect, test } from "vitest";
import { drawQrCodeMatrix } from "@sharadox/brand-generator-web-library/qr-code-matrix-draw";

test("draws the finder patterns, the timing patterns and the dark module", () => {
  const dark = drawQrCodeMatrix(
    1,
    "L",
    Array.from({ length: 19 }, () => 0),
    Array.from({ length: 7 }, () => 0),
  );
  const width = 21;
  const row = (y: number): string =>
    dark
      .slice(y * width, (y + 1) * width)
      .map((module) => (module ? "#" : "."))
      .join("");
  expect(dark).toHaveLength(width * width);
  expect(row(0).slice(0, 8)).toBe("#######.");
  expect(row(0).slice(-8)).toBe(".#######");
  expect(row(6).slice(0, 15)).toBe("#######.#.#.#.#");
  expect(dark[(width - 8) * width + 8]).toBe(true);
});
