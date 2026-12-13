import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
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
