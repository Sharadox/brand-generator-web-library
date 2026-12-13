import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import type { Configuration, PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import { readPhrases } from "@sharadox/brand-generator-web-library/phrase-read";

const settings = (name: string) => ({ name }) as PhraseSettings;
const configuration = (...names: string[]) => ({ phrases: names.map(settings) }) as Configuration;

function inputs(files: Record<string, string>): string {
  const folder = mkdtempSync(join(tmpdir(), "phrase-read-"));
  for (const [path, value] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), value);
  }
  return folder;
}

test("reads a phrase from its own index.txt, as written", () => {
  const folder = inputs({ "name/index.txt": "Sharadox" });
  expect(readPhrases(configuration("name"), folder)).toEqual([
    { folder: ["name"], value: "Sharadox", settings: settings("name") },
  ]);
});

test("names a product's phrase after the product first", () => {
  const folder = inputs({ "design/name/index.txt": "Design" });
  expect(readPhrases(configuration("design/name"), folder)[0]!.folder).toEqual(["design", "name"]);
});

test("reads one phrase per item data folder, sorted, skipping folders without index.txt", () => {
  const folder = inputs({
    "description/portuguese/index.txt": "Tecnologias que Simplificam o Mundo",
    "description/english/index.txt": "Technologies That Simplify the World",
    "description/draft/notes.txt": "not a phrase",
  });
  expect(readPhrases(configuration("description"), folder).map(({ folder, value }) => [folder, value])).toEqual([
    [["description", "english"], "Technologies That Simplify the World"],
    [["description", "portuguese"], "Tecnologias que Simplificam o Mundo"],
  ]);
});

test("tells the name of every phrase without input and leaves it out", () => {
  const missing: string[] = [];
  const folder = inputs({ "name/index.txt": "Sharadox" });
  const phrases = readPhrases(configuration("email", "name"), folder, (name) => missing.push(name));
  expect(missing).toEqual(["email"]);
  expect(phrases.map(({ value }) => value)).toEqual(["Sharadox"]);
  expect(readPhrases(configuration("email"), folder)).toEqual([]);
});
