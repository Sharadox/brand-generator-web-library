import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Configuration } from "@sharadox/brand-generator-web-library/configuration/type";
import type { Phrase } from "@sharadox/brand-generator-web-library/phrase-read/type";

/**
 * Every configured phrase that has an input: `<inputs>/<name>/index.txt`, or one per item data folder,
 * `<inputs>/<name>/<item data>/index.txt` (one per language), sorted. A product's phrase is named after the product
 * first (`design/name`). A phrase without input is not generated (`missing` is told its name).
 *
 * @example
 * readPhrases(configuration, "source/generator/input"); // [{ folder: ["name"], value: "Sharadox", … }, …]
 */
export function readPhrases(
  configuration: Configuration,
  inputs: string,
  missing: (name: string) => void = () => {},
): Phrase[] {
  const result: Phrase[] = [];
  for (const settings of configuration.phrases) {
    const folder = join(inputs, settings.name);
    const base = settings.name.split("/");
    if (existsSync(join(folder, "index.txt"))) {
      result.push({ folder: base, value: readFileSync(join(folder, "index.txt"), "utf8"), settings });
      continue;
    }
    if (!existsSync(folder)) {
      missing(settings.name);
      continue;
    }
    const items = readdirSync(folder)
      .filter((item) => existsSync(join(folder, item, "index.txt")))
      .sort();
    for (const item of items) {
      result.push({ folder: [...base, item], value: readFileSync(join(folder, item, "index.txt"), "utf8"), settings });
    }
  }
  return result;
}
