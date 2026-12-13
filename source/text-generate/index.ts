import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type {
  Backgrounds,
  Exports,
  LogotypeSettings,
  PhraseSettings,
} from "@sharadox/brand-generator-web-library/configuration/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { DrawnPhrase } from "@sharadox/brand-generator-web-library/logotype-generate/type";
import type { Phrase } from "@sharadox/brand-generator-web-library/phrase-read/type";
import type { TextPlacement } from "@sharadox/brand-generator-web-library/text-write/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import type { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { composeAsset, selectCompositions } from "@sharadox/brand-generator-web-library/asset-compose";
import { compositionFolder } from "@sharadox/brand-generator-web-library/background-generate";
import { generateLabels, generateQrCodes } from "@sharadox/brand-generator-web-library/label-generate";
import { generateLogotype } from "@sharadox/brand-generator-web-library/logotype-generate";
import { logotypeList } from "@sharadox/brand-generator-web-library/configuration-read";
import { specifyLines, writeLines } from "@sharadox/brand-generator-web-library/line-write";
import { LINE_INSET } from "@sharadox/brand-generator-web-library/text-font";
import {
  applyCasing,
  characterFolder,
  characterLabel,
  NAMED_CHARACTERS,
  placedGuides,
  placeText,
  textLayerStyle,
  writeCharacter,
  writeText,
} from "@sharadox/brand-generator-web-library/text-write";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** The documents of the text assets, and the folders (under `source/`) they own. */
export interface TextOutput {
  documents: AssetDocument[];
  folders: string[];
}

/** One text asset at one font: what its color styles, palettes and compositions are made from. */
interface TextAsset {
  namedView: XmlNode;
  typeface: string;
  weight: string;
  width: number;
  height: number;
  index: XmlNode[];
  template: XmlNode[];
  label: string;
  /** The empty outer parts at the top and bottom (default: a text line's). */
  inset?: [number, number];
}

/** A character a phrase needs: the character, its direction, color style and palette. */
type Need = [string, string, string, string];

/** Adds a need once. */
function need(needed: Need[], [character, direction, style, palette]: Need): void {
  if (!needed.some(([c, d, s, p]) => c === character && d === direction && s === style && p === palette)) {
    needed.push([character, direction, style, palette]);
  }
}

/** A phrase's color styles and palettes, and those of the logotypes showing it (in their palette for it). */
function writtenVariants(settings: PhraseSettings, logotypes: LogotypeSettings[]): [string, string][] {
  const written = settings.colorStyles.flatMap((style) =>
    settings.palettes.map((palette): [string, string] => [style, palette]),
  );
  for (const logotype of logotypes.filter(({ phrase }) => phrase === settings.name)) {
    const palette = logotype.phrasePalette ?? logotype.palette;
    for (const style of logotype.colorStyles) {
      if (!written.some(([s, p]) => s === style && p === palette)) written.push([style, palette]);
    }
  }
  return written;
}

function addTextAsset(
  design: BrandDesign,
  asset: TextAsset,
  background: Input,
  folder: string[],
  variants: [string, string][],
  backgrounds: Backgrounds | undefined,
  exports: Exports,
  result: AssetDocument[],
): void {
  for (const [style, palette] of variants) {
    const path = [...folder, style, palette];
    const alone: Layers = {
      namedView: asset.namedView,
      width: asset.width,
      height: asset.height,
      inset: asset.inset ?? [LINE_INSET, LINE_INSET],
      indexStyle: textLayerStyle(design, asset.typeface, asset.weight, palette).map(([key, value]) => [
        key,
        key === "fill" ? design.paint(palette, asset.width, asset.height) : value,
      ]),
      index: asset.index,
      guideStrokeWidth: "0.05",
      template: asset.template,
    };
    result.push(...writeDocuments(design, path, style, alone, exports));
    for (const [corner, canvas] of selectCompositions(design, backgrounds, undefined, style)) {
      const onBackground = composeAsset(design, alone, asset.label, background, canvas, corner, style);
      result.push(
        ...writeDocuments(design, compositionFolder(design, path, canvas, corner, style), style, onBackground, exports),
      );
    }
  }
}

/**
 * Every text asset: the phrases in each configured direction, typeface, weight, casing, color style and palette (with
 * their labels and compositions; a phrase of several lines left to right, each line in its own font and palette), the
 * characters they need (only in the variants and fonts they use), and the logotypes. A phrase in a gradient palette is
 * painted across its whole box. `font` loads a typeface at a weight.
 *
 * @example
 * const { documents, folders } = generateText(design, phrases, icon, background, font);
 */
export function generateText(
  design: BrandDesign,
  phrases: Phrase[],
  icon: Input | undefined,
  background: Input,
  font: (typeface: string, weight: string) => TextFont,
): TextOutput {
  const { configuration } = design;
  const logotypes = icon ? logotypeList(configuration) : [];
  const shown = (name: string) =>
    logotypes.some(
      (logotype) =>
        logotype.phrase === name ||
        (logotype.add ?? []).some((added) => (typeof added === "string" ? added : added.phrase) === name),
    );
  const drawn: DrawnPhrase[] = [];
  const { namedView } = background;
  const documents: AssetDocument[] = [];
  const folders: string[] = [];
  for (const phrase of phrases) {
    if (!folders.includes(phrase.folder[0]!)) folders.push(phrase.folder[0]!);
    const labeled = phrase.settings.labeled;
    if (labeled?.qr?.assets) {
      documents.push(...generateQrCodes(design, labeled, phrase.value, background));
      for (const label of labeled.labels) {
        const name = label.text.toLowerCase();
        if (label.qr !== undefined && !folders.includes(name)) folders.push(name);
      }
    }
  }
  // The characters the lines of multi-line phrases need, by their own typeface and weight.
  const lineNeeds = new Map<string, Need[]>();
  for (const { lines, settings } of phrases) {
    if (!lines) continue;
    for (const typeface of settings.typefaces) {
      for (const weight of settings.weights) {
        for (const casing of settings.casings) {
          for (const [style, palette] of writtenVariants(settings, logotypes)) {
            for (const line of specifyLines(lines, settings, { typeface, weight, casing, palette })) {
              const key = `${line.typeface} ${line.weight}`;
              const needed = lineNeeds.get(key) ?? [];
              lineNeeds.set(key, needed);
              for (const glyph of font(line.typeface, line.weight).layout(line.text).glyphs) {
                need(needed, [glyph.character, "left-to-right", style, line.palette]);
              }
            }
          }
        }
      }
    }
  }
  const characterFolders: string[] = [];
  const characterExports = configuration.characters.exports;
  for (const { name: typeface } of configuration.typefaces) {
    for (const { name: weight } of configuration.weights) {
      const using = phrases.filter(
        ({ settings }) => settings.typefaces.includes(typeface) && settings.weights.includes(weight),
      );
      const fromLines = lineNeeds.get(`${typeface} ${weight}`);
      if (!using.length && !fromLines) continue;
      const loaded = font(typeface, weight);
      const asset = (placement: TextPlacement, index: XmlNode[], label: string): TextAsset => ({
        namedView,
        typeface,
        weight,
        width: placement.width,
        height: placement.height,
        index,
        template: placedGuides(placement),
        label,
      });
      const needed: Need[] = [...(fromLines ?? [])];
      for (const phrase of using) {
        const { settings } = phrase;
        const label = settings.name;
        const variants = settings.colorStyles.flatMap((style) =>
          settings.palettes.map((palette): [string, string] => [style, palette]),
        );
        for (const casing of settings.casings) {
          const fonts: [string, string, string] = [typeface, weight, casing];
          if (phrase.lines) {
            const { lines } = phrase;
            const drawLines = (align: string, palette: string) => {
              const variant = { typeface, weight, casing, palette };
              return writeLines(design, specifyLines(lines, settings, variant), variant, font, label, align);
            };
            for (const [style, palette] of variants) {
              const drawnLines = drawLines(settings.align ?? "start", palette);
              addTextAsset(
                design,
                { namedView, typeface, weight, ...drawnLines, label },
                background,
                [...phrase.folder, "left-to-right", ...fonts],
                [[style, palette]],
                settings.backgrounds,
                settings.exports,
                documents,
              );
            }
            if (shown(settings.name)) {
              const first = drawLines("start", settings.palettes[0]!);
              drawn.push({
                settings,
                item: phrase.folder.slice(1),
                direction: "left-to-right",
                fonts,
                ...first,
                lines: drawLines,
              });
            }
            continue;
          }
          const text = applyCasing(phrase.value, casing);
          const { letterSpacing } = settings;
          const layout = loaded.layout(text, letterSpacing);
          for (const glyph of layout.glyphs) {
            for (const direction of settings.directions) {
              for (const [style, palette] of writtenVariants(settings, logotypes)) {
                need(needed, [glyph.character, direction, style, palette]);
              }
            }
          }
          const baked = settings.palettes.some((palette) => design.hasGradient(palette));
          for (const direction of settings.directions) {
            const placement = placeText(layout, direction, settings.reversed ?? false);
            const index = writeText(loaded, layout, placement, text, label, { baked, letterSpacing });
            if (shown(settings.name)) {
              drawn.push({
                settings,
                item: phrase.folder.slice(1),
                direction,
                fonts,
                width: placement.width,
                height: placement.height,
                template: placedGuides(placement),
                index,
              });
            }
            if (settings.labeled && direction === "left-to-right") {
              const textFont = font(settings.labeled.typeface, settings.labeled.weight);
              documents.push(
                ...generateLabels(
                  design,
                  settings.labeled,
                  { item: phrase.folder, direction, fonts, label, text, layout, index, palettes: settings.palettes },
                  textFont,
                  background,
                ),
              );
            }
            addTextAsset(
              design,
              asset(placement, index, label),
              background,
              [...phrase.folder, direction, ...fonts],
              variants,
              settings.backgrounds,
              settings.exports,
              documents,
            );
          }
        }
      }
      const characters: [string, string][] = [];
      for (const [character, direction] of needed) {
        if (!characters.some(([c, d]) => c === character && d === direction)) characters.push([character, direction]);
      }
      for (const [character, direction] of characters) {
        const variants = needed
          .filter(([c, d]) => c === character && d === direction)
          .map(([, , style, palette]): [string, string] => [style, palette]);
        const [nameFolder, casing] = characterFolder(character);
        if (!characterFolders.includes(nameFolder)) characterFolders.push(nameFolder);
        const folder = [nameFolder, direction, typeface, weight, ...(casing ? [casing] : [])];
        const character_ = writeCharacter(loaded, character);
        const placement = placeText(loaded.layout(character), direction, false);
        const [x] = placement.at[0]!;
        const nodes =
          x === 0
            ? character_.nodes
            : [
                element(
                  "g",
                  [
                    ["transform", `translate(${writeNumber(x)} 0)`],
                    ["inkscape:label", characterLabel(character)],
                  ],
                  character_.nodes,
                ),
              ];
        addTextAsset(
          design,
          asset(placement, nodes, "character"),
          background,
          folder,
          variants,
          configuration.characters.backgrounds,
          characterExports,
          documents,
        );
      }
    }
  }
  for (const logotype of logotypes) documents.push(...generateLogotype(design, logotype, drawn, icon!, background));
  folders.push(...characterFolders);
  return { documents, folders };
}

/**
 * Whether a folder under `source/` holds a character asset: a single character, or a named one.
 *
 * @example
 * isCharacterFolder("s"); // true
 */
export function isCharacterFolder(name: string): boolean {
  return [...name].length === 1 || Object.values(NAMED_CHARACTERS).includes(name);
}
