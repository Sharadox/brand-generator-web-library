import { join } from "node:path";
import { expect, test } from "vitest";
import { extrema, inkExtent, TextFont } from "@sharadox/brand-generator-web-library/text-font";

const font = new TextFont(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf"));

test("lays out a text glyph by glyph from the first ink to the last, skipping glyphs without ink", () => {
  const layout = font.layout("a b");
  expect(layout.glyphs.map(({ character }) => character)).toEqual(["a", "b"]);
  expect(layout.glyphs[0]!.position).toBe(0);
  expect(layout.width).toBeCloseTo(layout.glyphs[1]!.position + layout.glyphs[1]!.inkWidth, 12);
  expect(font.layout("").width).toBe(0);
});

test("spaces letters by a share of the font size, as CSS letter-spacing, the ink still measured", () => {
  const [, plain] = font.layout("a b").glyphs;
  const spaced = font.layout("a b", 0.5);
  // Two advances (the space's and the a's) each grow by half the font size (22).
  expect(spaced.glyphs[1]!.position).toBeCloseTo(plain!.position + 22, 9);
  expect(spaced.width).toBeCloseTo(spaced.glyphs[1]!.position + spaced.glyphs[1]!.inkWidth, 12);
});

test("draws a glyph as absolute commands with its ink at x = 0 and the baseline at y = 24", () => {
  const [glyph] = font.layout("S").glyphs;
  expect(glyph!.path).toMatch(/^M 6\.49 24\.352 (L|Q) /);
  expect(glyph!.path).toMatch(/ Z$/);
  expect(glyph!.bearing).toBeGreaterThan(0);
});

test("says when the font would join characters into a ligature", () => {
  expect(font.joins("fi")).toBe(true);
  expect(font.joins("ab")).toBe(false);
  expect(font.layout("fi").glyphs).toHaveLength(2);
});

test("finds the parameters of curve extrema", () => {
  expect(extrema([0, 1, 0])).toEqual([0.5]);
  expect(extrema([0, 1, 2])).toEqual([]);
  expect(extrema([0, 0, 2])).toEqual([]);
  expect(extrema([0, 1, 1, 0])).toEqual([0.5]);
  expect(extrema([0, 1, 2, 3])).toEqual([]);
  expect(extrema([0, 0, 0, 0])).toEqual([]);
  expect(extrema([0, 2, -1, 0]).length).toBe(2);
  expect(extrema([0, 1, 3, 2]).every((t) => t > 0 && t < 1)).toBe(true);
  expect(extrema([0, 3, -3, 1])).toHaveLength(2);
  expect(extrema([0, 1, 2, 4])).toEqual([]);
  expect(extrema([0, 1])).toEqual([]);
});

test("measures the exact horizontal ink extent of contours", () => {
  expect(inkExtent([])).toBeUndefined();
  expect(
    inkExtent([
      [
        [
          [0, 0],
          [4, 0],
        ],
        [
          [4, 0],
          [6, 2],
          [4, 4],
        ],
        [
          [4, 4],
          [-2, 4],
          [-2, 0],
          [0, 0],
        ],
      ],
    ]),
  ).toEqual([-1.1961524227066318, 5]);
});

test("draws the cubic outlines of an OpenType font with PostScript outlines", () => {
  const otf = new TextFont(join(process.cwd(), "source/text-font/test-fixture/Geist-SemiBold.otf"));
  expect(otf.layout("S").glyphs[0]!.path).toMatch(/^M 6\.49 24\.352 C /);
});
