import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Configuration, PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { Phrase, PhraseLineText } from "@sharadox/brand-generator-web-library/phrase-read/type";

/** A phrase's input values: one without item folders (`[]`), or one per item folder. */
type Values = [string[], string][];

/** A phrase's input: `<inputs>/<name>/index.txt`, or one per item data folder, sorted; none without input. */
function readValues(inputs: string, name: string): Values | undefined {
  const folder = join(inputs, name);
  if (existsSync(join(folder, "index.txt"))) return [[[], readFileSync(join(folder, "index.txt"), "utf8")]];
  if (!existsSync(folder)) return undefined;
  return readdirSync(folder)
    .filter((item) => existsSync(join(folder, item, "index.txt")))
    .sort()
    .map((item) => [[item], readFileSync(join(folder, item, "index.txt"), "utf8")]);
}

/**
 * Every configured phrase that has an input: `<inputs>/<name>/index.txt`, or one per item data folder,
 * `<inputs>/<name>/<item data>/index.txt` (one per language), sorted. A product's phrase is named after the product
 * first (`design/name`). A phrase without input is not generated (`missing` is told its name). A multi-line phrase
 * (`lines`) takes one input line per line, or another phrase's lines (the same item folder, or its one value), each
 * with its style; one made only of others' lines has the item folders they have.
 *
 * @example
 * readPhrases(configuration, "source/generator/input"); // [{ folder: ["name"], value: "Sharadox", … }, …]
 */
export function readPhrases(
  configuration: Configuration,
  inputs: string,
  missing: (name: string) => void = () => {},
): Phrase[] {
  const values = new Map<string, Values | undefined>();
  const valuesOf = (name: string) => {
    if (!values.has(name)) values.set(name, readValues(inputs, name));
    return values.get(name);
  };
  const result: Phrase[] = [];
  for (const settings of configuration.phrases) {
    const base = settings.name.split("/");
    const own = !settings.lines || settings.lines.some((line) => line.phrase === undefined);
    let found = own ? valuesOf(settings.name) : undefined;
    if (!own) {
      const items = new Set<string>();
      for (const line of settings.lines!) {
        for (const [item] of valuesOf(line.phrase!) ?? []) if (item.length) items.add(item[0]!);
      }
      found = items.size ? [...items].sort().map((item) => [[item], ""]) : [[[], ""]];
    }
    if (found === undefined) {
      missing(settings.name);
      continue;
    }
    for (const [item, value] of found) {
      const folder = [...base, ...item];
      if (!settings.lines) {
        result.push({ folder, value, settings });
        continue;
      }
      const lines = readLines(configuration, settings, folder, item, own ? value.split("\n") : [], valuesOf);
      result.push({ folder, value: lines.map(({ text }) => text).join("\n"), settings, lines });
    }
  }
  return result;
}

function readLines(
  configuration: Configuration,
  settings: PhraseSettings,
  folder: string[],
  item: string[],
  input: string[],
  valuesOf: (name: string) => Values | undefined,
): PhraseLineText[] {
  const lines: PhraseLineText[] = [];
  const own = settings.lines!.filter((line) => line.phrase === undefined).length;
  if (own && own !== input.length) {
    throw new Error(`the input of \`${settings.name}\` has ${input.length} lines, its configuration ${own}`);
  }
  let next = 0;
  for (const { phrase, ...style } of settings.lines!) {
    if (phrase === undefined) {
      lines.push({ text: input[next++]!, style });
      continue;
    }
    const found = valuesOf(phrase);
    if (!found?.length) throw new Error(`\`${settings.name}\` takes a line from \`${phrase}\`, which has no input`);
    const value = found.find(([other]) => !other.length || other[0] === item[0]);
    if (!value) {
      throw new Error(`\`${folder.join("/")}\` takes a line from \`${phrase}\`, which has no \`${item[0]}\``);
    }
    const source = configuration.phrases.find(({ name }) => name === phrase)!;
    const texts = value[1].split("\n");
    const defaults = { lineHeight: source.lineHeight, letterSpacing: source.letterSpacing };
    if (!source.lines) {
      if (texts.length !== 1) {
        throw new Error(`\`${settings.name}\` takes one line from \`${phrase}\`, which has ${texts.length}`);
      }
      lines.push({ text: texts[0]!, style: clean({ ...defaults, ...style }) });
      continue;
    }
    source.lines.forEach((sourceStyle, index) => {
      const merged = {
        ...defaults,
        ...style,
        ...sourceStyle,
        phrase: undefined,
        gap: index === 0 ? style.gap : sourceStyle.gap,
      };
      lines.push({ text: texts[index]!, style: clean(merged) });
    });
  }
  return lines;
}

/** A style without its undefined keys. */
function clean<T extends object>(style: T): T {
  return Object.fromEntries(Object.entries(style).filter(([, value]) => value !== undefined)) as T;
}
