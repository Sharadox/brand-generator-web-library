import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { writePdf } from "@sharadox/brand-generator-web-library/pdf-write";
import type { PdfColor } from "@sharadox/brand-generator-web-library/pdf-write/type";

/** The workspace: the folder holding the repositories (`~/source`), from a worktree or from the main folder. */
const WORKSPACE = [resolve(process.cwd(), "../../.."), resolve(process.cwd(), "..")].find((folder) =>
  existsSync(join(folder, "sharadox-brand-generator", "input", "default", "index.json")),
);

/** The brand checkouts whose committed business-card PDFs are the ground truth. */
const BRANDS = ["sharadox-brand", "micael-pires-brand"];

/** Every `index.pdf` under a folder whose path goes through `business-card`. */
function findPdfs(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      return findPdfs(path);
    }
    return name === "index.pdf" && path.includes("/business-card/") ? [path] : [];
  });
}

const pdfs =
  WORKSPACE === undefined
    ? []
    : BRANDS.filter((brand) => existsSync(join(WORKSPACE, brand, "source"))).flatMap((brand) =>
        findPdfs(join(WORKSPACE, brand, "source")),
      );

/** The generator's default configuration: color styles, palettes, print settings. */
interface Configuration {
  palettes: string[];
  colorStyles: { name: string; colors?: Record<string, string>; cmyk?: Record<string, number[]> }[];
  print: { outputConditionIdentifier: string; outputCondition: string; registryName: string; date: number[] };
}

test.skipIf(pdfs.length === 0)("regenerates every committed business-card PDF byte for byte", () => {
  const configuration = JSON.parse(
    readFileSync(join(WORKSPACE!, "sharadox-brand-generator", "input", "default", "index.json"), "utf8"),
  ) as Configuration;
  const palettes = configuration.palettes;
  const mismatches: string[] = [];
  for (const path of pdfs) {
    const folders = path.split("/");
    const styleName = folders.at(-3)!;
    const style = configuration.colorStyles.find(({ name }) => name === styleName)!;
    const colors: PdfColor[] = palettes.map((palette) => {
      const hex = style.colors![palette]!;
      const cmyk = style.cmyk![palette]!;
      return {
        rgb: [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number],
        cmyk: cmyk as [number, number, number, number],
      };
    });
    const svg = readFileSync(join(path, "..", "index.svg"), "utf8");
    const pdf = writePdf(svg, {
      canvas: { name: "business-card", width: 89, height: 59, bleed: 2 },
      colors,
      print: {
        outputConditionIdentifier: configuration.print.outputConditionIdentifier,
        outputCondition: configuration.print.outputCondition,
        registryName: configuration.print.registryName,
        date: configuration.print.date as [number, number, number],
      },
      producer: "sharadox-brand-generator",
    });
    if (!Buffer.from(pdf).equals(readFileSync(path))) {
      mismatches.push(path);
    }
  }
  expect(mismatches).toEqual([]);
  expect(pdfs.length).toBeGreaterThanOrEqual(18);
});
