import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";
import { readInput } from "@sharadox/brand-generator-web-library/input-read";
import { generateIcon } from "@sharadox/brand-generator-web-library/icon-generate";
import { DEFAULT_BACKGROUND } from "@sharadox/brand-generator-web-library/brand-generate/default-background";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";

const fixture = (name: string) => readFileSync(join(process.cwd(), "source/icon-generate/test-fixture", name), "utf8");
const design = new BrandDesign(
  readConfiguration(
    JSON.parse(readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8")),
  ),
);
const icon = readInput(design, fixture("input.svg"), design.configuration.icon.palette);
const background = readInput(design, DEFAULT_BACKGROUND, design.configuration.background.palette);
const documents = generateIcon(design, icon, background);
const folders = documents.map(({ folder }) => folder.join("/"));

test("writes the icon alone in every corner style and color style, each in its 3 variants", () => {
  expect(folders).toContain("icon/square/black/brand");
  expect(folders).toContain("icon/rounded/inherit/brand/template");
  expect(folders).toContain("icon/circle/white/brand/add/template");
  expect(documents.filter(({ folder }) => folder.length === 4)).toHaveLength(9);
});

test("adds the icon to its configured backgrounds, the padded canvas without a canvas folder", () => {
  expect(folders).toContain("icon/square/black/brand/add/background/square/black/background");
  expect(folders).toContain("icon/circle/white/brand/add/background/16x9/square/white/background/template");
  expect(folders.some((folder) => folder.includes("16x9/square/inherit"))).toBe(false);
});

test("writes exactly the folders of the committed brand", () => {
  expect([...folders].sort()).toEqual(fixture("folders.txt").trim().split("\n"));
});

test("rounds the icon's corners as the committed rounded icon", () => {
  const document = documents.find(({ folder }) => folder.join("/") === "icon/rounded/black/brand")!;
  expect(readXml(writeXml(design.resolve(document.tree, document.style)))).toEqual(
    readXml(fixture("rounded-black.svg")),
  );
});

test("draws the icon in every configured palette, the input's palette taken over by each", () => {
  const plain = new BrandDesign({
    ...design.configuration,
    icon: { ...design.configuration.icon, palettes: ["brand", "foreground"], backgrounds: undefined },
  });
  const drawn = generateIcon(plain, icon, background);
  const white = drawn.find(({ folder }) => folder.join("/") === "icon/square/black/foreground")!;
  expect(writeXml(white.tree)).toContain(
    'style="fill: {foreground}; fill-rule: evenodd; stroke: none; stroke-width: 0"',
  );
  expect(drawn.filter(({ folder }) => folder.length === 4)).toHaveLength(18);
});

test("paints a gradient icon across its whole box", () => {
  const value = JSON.parse(
    readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8"),
  ) as Record<string, unknown>;
  const [black, white, ...rest] = value.colorStyles as Record<string, unknown>[];
  const gold = {
    angle: 90,
    stops: [
      { offset: 0, color: "#c9a24e" },
      { offset: 1, color: "#f6e3a8" },
    ],
  };
  const golden = new BrandDesign(
    readConfiguration(
      mergeConfiguration(value, {
        colorStyles: [
          mergeConfiguration(black, { gradients: { brand: gold } }),
          mergeConfiguration(white, { gradients: { brand: gold } }),
          ...rest,
        ],
        icon: { backgrounds: null },
      }),
    ),
  );
  const drawn = generateIcon(golden, icon, background);
  expect(writeXml(drawn[0]!.tree)).toContain("fill: {brand 0 0 32 32}");
});

test("writes another icon to its own folder, with the icon's settings", () => {
  const other = generateIcon(design, icon, background, "calendar/icon").map(({ folder }) => folder.join("/"));
  expect(other).toHaveLength(folders.length);
  expect(other).toContain("calendar/icon/rounded/white/brand");
  expect(other).toContain("calendar/icon/square/black/brand/add/background/square/black/background");
  expect(other.every((folder) => folder.startsWith("calendar/icon/"))).toBe(true);
});
