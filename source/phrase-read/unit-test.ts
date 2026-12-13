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

const lined = (name: string, lines: PhraseSettings["lines"], more: Partial<PhraseSettings> = {}) =>
  ({ name, lines, ...more }) as PhraseSettings;

test("reads a multi-line phrase: each input line with its line's style", () => {
  const folder = inputs({ "description/english/index.txt": "Made by Hand\nMade for You" });
  const description = lined("description", [{}, { palette: "accent" }]);
  expect(readPhrases({ phrases: [description] } as Configuration, folder)).toEqual([
    {
      folder: ["description", "english"],
      value: "Made by Hand\nMade for You",
      settings: description,
      lines: [
        { text: "Made by Hand", style: {} },
        { text: "Made for You", style: { palette: "accent" } },
      ],
    },
  ]);
});

test("refuses an input with more or fewer lines than configured", () => {
  const folder = inputs({ "description/index.txt": "One\nTwo" });
  expect(() => readPhrases({ phrases: [lined("description", [{}])] } as Configuration, folder)).toThrow(
    "the input of `description` has 2 lines, its configuration 1",
  );
  expect(() => readPhrases({ phrases: [lined("description", [{}, {}, {}])] } as Configuration, folder)).toThrow(
    "the input of `description` has 2 lines, its configuration 3",
  );
});

test("takes lines from other phrases: the same item, or the one value; a multi-line one with its own styles", () => {
  const folder = inputs({
    "eyebrow/english/index.txt": "Upholstery",
    "eyebrow/portuguese/index.txt": "Estofos",
    "description/english/index.txt": "Made by Hand\nMade for You",
    "description/portuguese/index.txt": "Feito à Mão\nFeito para Si",
    "name/index.txt": "Luis Pires Decor",
  });
  const description = lined("description", [{}, { palette: "accent", gap: 1 }], { lineHeight: 22 });
  const eyebrow = { name: "eyebrow", letterSpacing: 0.3 } as PhraseSettings;
  const headline = lined("headline", [
    { phrase: "eyebrow", size: 0.2 },
    { phrase: "description", gap: 4, lineHeight: 30 },
    { phrase: "name", palette: "middleground" },
  ]);
  const phrases = readPhrases(
    { phrases: [eyebrow, description, settings("name"), headline] } as Configuration,
    folder,
  ).filter(({ settings: { name } }) => name === "headline");
  expect(phrases.map(({ folder }) => folder)).toEqual([
    ["headline", "english"],
    ["headline", "portuguese"],
  ]);
  expect(phrases[1]!.value).toBe("Estofos\nFeito à Mão\nFeito para Si\nLuis Pires Decor");
  expect(phrases[0]!.lines).toEqual([
    { text: "Upholstery", style: { letterSpacing: 0.3, size: 0.2 } },
    { text: "Made by Hand", style: { lineHeight: 30, gap: 4 } },
    { text: "Made for You", style: { lineHeight: 30, palette: "accent", gap: 1 } },
    { text: "Luis Pires Decor", style: { palette: "middleground" } },
  ]);
});

test("refuses a line taken from a phrase without the item or without input, and a multi-line value as one line", () => {
  const folder = inputs({
    "eyebrow/english/index.txt": "Upholstery",
    "description/portuguese/index.txt": "Feito à Mão",
    "name/index.txt": "Luis\nPires",
  });
  const read =
    (...phrases: PhraseSettings[]) =>
    () =>
      readPhrases({ phrases } as Configuration, folder);
  expect(
    read(
      settings("eyebrow"),
      settings("description"),
      lined("headline", [{ phrase: "eyebrow" }, { phrase: "description" }]),
    ),
  ).toThrow("`headline/english` takes a line from `description`, which has no `english`");
  expect(read(lined("headline", [{ phrase: "slogan" }]))).toThrow(
    "`headline` takes a line from `slogan`, which has no input",
  );
  expect(read(settings("name"), lined("headline", [{ phrase: "name" }]))).toThrow(
    "`headline` takes one line from `name`, which has 2",
  );
});

test("tells a multi-line phrase of its own lines without input, and reads one made only of others' lines", () => {
  const missing: string[] = [];
  const folder = inputs({ "name/index.txt": "Luis Pires Decor" });
  const phrases = readPhrases(
    {
      phrases: [settings("name"), lined("description", [{}]), lined("contact", [{ phrase: "name" }])],
    } as Configuration,
    folder,
    (name) => missing.push(name),
  );
  expect(missing).toEqual(["description"]);
  expect(phrases.at(-1)).toMatchObject({ folder: ["contact"], value: "Luis Pires Decor" });
});
