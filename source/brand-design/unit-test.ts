import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BrandDesign, writeTransform } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { element } from "@sharadox/brand-generator-web-library/xml-node";

const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);

test("finds a color style's settings and refuses an unknown one", () => {
  expect(design.colorStyle("inherit")).toEqual({ name: "inherit", light: "white", dark: "black" });
  expect(() => design.colorStyle("red")).toThrow("unknown color style `red`");
});

test("tells a light/dark color style from one with colors of its own", () => {
  expect(design.followsSystem("inherit")).toBe(true);
  expect(design.followsSystem("black")).toBe(false);
  expect(design.drawableStyles()).toEqual(["black", "white"]);
});

test("gives the light and dark color styles of a pair, or the style itself", () => {
  expect([design.light("inherit"), design.dark("inherit")]).toEqual(["white", "black"]);
  expect([design.light("black"), design.dark("black")]).toEqual(["black", "black"]);
});

test("gives a palette's hex value, the dark style's for a pair", () => {
  expect(design.hex("white", "middleground")).toBe("#5e5e5e");
  expect(design.hex("inherit", "middleground")).toBe("#a1a1a1");
  expect(() => design.hex("black", "accent")).toThrow("the color style `black` has no `accent`");
});

test("writes and reads palette tokens", () => {
  expect(design.token("brand")).toBe("{brand}");
  expect(() => design.token("accent")).toThrow("unknown palette `accent`");
  expect(design.paletteOfToken("{middleground}")).toBe("middleground");
  expect(design.paletteOfToken("#ffffff")).toBeUndefined();
});

test("resolves every palette token of a tree to a color style's hex values", () => {
  const tree = element(
    "svg",
    [["pagecolor", "{background}"]],
    [element("g", [["style", "fill: {brand}; stroke: {middleground}; stroke-width: 0"]])],
  );
  expect(design.resolve(tree, "white")).toEqual(
    element(
      "svg",
      [["pagecolor", "#ffffff"]],
      [element("g", [["style", "fill: #000000; stroke: #5e5e5e; stroke-width: 0"]])],
    ),
  );
});

test("gives a corner style's radius and the sharp corner style", () => {
  expect(design.radius("circle")).toBe(2);
  expect(() => design.radius("cut")).toThrow("unknown corner style `cut`");
  expect(design.sharpCorner()).toBe("square");
});

test("lists the padded canvas, then the configured ones, with their folders", () => {
  expect(design.canvases()).toEqual(["padded", "1x1", "16x9", "9x16", "business-card"]);
  expect(design.canvas("padded")).toBeUndefined();
  expect(design.canvas("16x9")).toEqual({ name: "16x9", width: 1920, height: 1080 });
  expect(() => design.canvas("4x3")).toThrow("unknown canvas `4x3`");
  expect(design.canvasFolder("padded")).toEqual([]);
  expect(design.canvasFolder("1x1")).toEqual(["1x1"]);
});

test("sizes the padded canvas by the asset and a configured canvas by its settings", () => {
  expect(design.canvasSize("padded", 32, 10)).toEqual([64, 42]);
  expect(design.canvasSize("9x16", 32, 10)).toEqual([1080, 1920]);
});

test("places an asset: moved by the padding, within half a ratio canvas, or at a print canvas's asset width", () => {
  expect(design.canvasPlacement("padded", 32, 32)).toEqual({ x: 16, y: 16, scale: 1 });
  expect(design.canvasPlacement("1x1", 32, 32)).toEqual({ x: 270, y: 270, scale: 16.875 });
  expect(design.canvasPlacement("16x9", 32, 32)).toEqual({ x: 690, y: 270, scale: 16.875 });
  expect(design.canvasPlacement("9x16", 64, 32)).toEqual({ x: 270, y: 825, scale: 8.4375 });
  expect(design.canvasPlacement("business-card", 30, 10)).toEqual({ x: 14.5, y: 19.5, scale: 2 });
});

test("scales the guides' stroke by a configured canvas's shorter side over 32", () => {
  expect(design.guideStrokeWidth("padded")).toBe("0.05");
  expect(design.guideStrokeWidth("16x9")).toBe("calc(0.05 * 33.75)");
  expect(design.guideStrokeWidth("business-card")).toBe("calc(0.05 * 1.84375)");
});

test("writes a placement as a transform, with the scale only when scaled", () => {
  expect(writeTransform({ x: 690, y: 270, scale: 16.875 })).toBe("translate(690 270) scale(16.875)");
  expect(writeTransform({ x: 16, y: 16, scale: 1 })).toBe("translate(16 16)");
});
