import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type {
  AddedPhrase,
  Backgrounds,
  LogotypeSettings,
} from "@sharadox/brand-generator-web-library/configuration/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { DrawnPhrase } from "@sharadox/brand-generator-web-library/logotype-generate/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { composeAsset, placed, selectCompositions, styled } from "@sharadox/brand-generator-web-library/asset-compose";
import { writeTransform } from "@sharadox/brand-generator-web-library/brand-design";
import { compositionFolder } from "@sharadox/brand-generator-web-library/background-generate";
import { applyCornerToArtwork, applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";
import { LINE_INSET } from "@sharadox/brand-generator-web-library/text-font";
import { textLayerStyle } from "@sharadox/brand-generator-web-library/text-write";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

const same = (a: readonly [string, string], b: readonly [string, string]) => a[0] === b[0] && a[1] === b[1];
const includes = (list: [string, string][], property: [string, string]) => list.some((other) => same(other, property));

const translate = (x: number, y: number) =>
  x !== 0 || y !== 0 ? `translate(${writeNumber(x)} ${writeNumber(y)})` : undefined;

/** A group labeled `label`, moved to (x, y) if needed and scaled (its guides' stroke kept on screen). */
function group(label: string, x: number, y: number, children: XmlNode[], scale = 1, guides = false): XmlNode {
  const moved = translate(x, y);
  const transform = scale === 1 ? moved : writeTransform({ x, y, scale });
  const attributes: [string, string][] = transform ? [["transform", transform]] : [];
  if (guides && scale !== 1) attributes.push(["style", writeStyle([["stroke-width", writeNumber(0.05 / scale)]])]);
  attributes.push(["inkscape:label", label]);
  return element("g", attributes, children);
}

/** How a multi-line phrase's lines line up in a logotype direction: toward the icon, or centered above or below it (an unknown direction is refused after). */
const ALIGN: Record<string, string> = {
  "left-to-right": "start",
  "right-to-left": "end",
  "top-to-bottom": "center",
  "bottom-to-top": "center",
};

const addedName = (added: AddedPhrase) => (typeof added === "string" ? added : added.phrase);

/** Whether an added phrase selection keeps a drawn variant (its fonts and palette). */
export function selects(added: AddedPhrase, name: string, fonts: string[], palette: string): boolean {
  if (addedName(added) !== name) return false;
  if (typeof added === "string") return true;
  const keeps = (list: string[] | undefined, value: string) => list === undefined || list.includes(value);
  return (
    keeps(added.typefaces, fonts[0]!) &&
    keeps(added.weights, fonts[1]!) &&
    keeps(added.casings, fonts[2]!) &&
    keeps(added.palettes, palette)
  );
}

/** A drawn phrase's layer style in a palette: a gradient palette painted across the phrase. */
const phraseStyle = (design: BrandDesign, phrase: DrawnPhrase, palette: string) =>
  textLayerStyle(design, phrase.fonts[0], phrase.fonts[1], palette).map(([key, value]): [string, string] => [
    key,
    key === "fill" ? design.paint(palette, phrase.width, phrase.height) : value,
  ]);

/** Adds a phrase below the logotype (`bottom-to-top`: above it), scaled to the logotype's width. */
function addPhrase(
  design: BrandDesign,
  logotype: Layers,
  direction: string,
  phrase: DrawnPhrase,
  palette: string,
  gap: number,
): Layers {
  const scale = logotype.width / phrase.width;
  const phraseHeight = phrase.height * scale;
  const inset = LINE_INSET * scale;
  const [top, bottom] = logotype.inset;
  let logotypeY: number, phraseY: number, height: number, spaced: [number, number];
  if (direction === "bottom-to-top") {
    logotypeY = phraseHeight - inset + gap - top;
    phraseY = 0;
    height = Math.max(logotypeY + logotype.height, phraseHeight);
    spaced = [inset, bottom];
  } else {
    logotypeY = 0;
    phraseY = logotype.height - bottom + gap - inset;
    height = Math.max(phraseY + phraseHeight, logotype.height);
    spaced = [top, inset];
  }
  const { width } = logotype;
  const moved = translate(0, phraseY);
  const transform = moved ? `${moved} scale(${writeNumber(scale)})` : `scale(${writeNumber(scale)})`;
  const ownStyle = phraseStyle(design, phrase, palette);
  const fontDiffers = ownStyle.some(
    ([key, value]) => key.startsWith("font-") && !includes(logotype.indexStyle, [key, value]),
  );
  const own = ownStyle.filter(
    (property) => !includes(logotype.indexStyle, property) || (fontDiffers && property[0].startsWith("font-")),
  );
  const phraseAttributes: [string, string][] = [["transform", transform]];
  if (own.length) phraseAttributes.push(["style", writeStyle(own)]);
  phraseAttributes.push(["inkscape:label", phrase.settings.name]);
  return {
    namedView: logotype.namedView,
    width,
    height,
    inset: spaced,
    indexStyle: logotype.indexStyle,
    index: [group("logotype", 0, logotypeY, logotype.index), element("g", phraseAttributes, phrase.index)],
    guideStrokeWidth: logotype.guideStrokeWidth,
    template: [
      group("logotype", 0, logotypeY, logotype.template),
      element(
        "g",
        [
          ["transform", transform],
          ["style", writeStyle([["stroke-width", writeNumber(0.05 / scale)]])],
          ["inkscape:label", phrase.settings.name],
        ],
        phrase.template,
      ),
      element("rect", [
        ["x", "0"],
        ["y", "0"],
        ["width", writeNumber(width)],
        ["height", writeNumber(height)],
        ["rx", "0"],
        ["ry", "0"],
        ["inkscape:label", "border"],
      ]),
    ],
  };
}

/** The guides' border of a part, `width` by `height`. */
const border = (width: number, height: number) =>
  element("rect", [
    ["x", "0"],
    ["y", "0"],
    ["width", writeNumber(width)],
    ["height", writeNumber(height)],
    ["rx", "0"],
    ["ry", "0"],
    ["inkscape:label", "border"],
  ]);

/**
 * Moves a drawn node (the phrase's group or the icon) by (x, y) more. Only the second part's node moves, and it never
 * sits at the logotype's origin, so it has the transform the logotype gave it, starting with its translation
 * (`translate`, `writeTransform`), which takes the move.
 */
function moved(node: XmlNode, x: number, y: number): XmlNode {
  if (x === 0 && y === 0) return node;
  const at = node.attributes.findIndex(([key]) => key === "transform");
  const attributes = [...node.attributes];
  const before = attributes[at]![1];
  const start = /^translate\((\S+) (\S+)\)/.exec(before)!;
  const shifted = `translate(${writeNumber(Number(start[1]) + x)} ${writeNumber(Number(start[2]) + y)})`;
  attributes[at] = ["transform", `${shifted}${before.slice(start[0].length)}`];
  return { ...node, attributes };
}

/**
 * A logotype cut in two at the middle of the space between its icon and its phrase (`parts`): the icon's part and the phrase's, each the whole
 * logotype's height (width, one above the other) and its own side of the cut, each drawing only its own.
 */
function cutParts(
  whole: Layers,
  direction: string,
  iconAt: [number, number],
  nameAt: [number, number],
  [iw, ih]: [number, number],
  [nw, nh]: [number, number],
  [insetTop, insetBottom]: [number, number],
  index: XmlNode[],
  template: XmlNode[],
): [string, Layers][] {
  const across = direction === "left-to-right" || direction === "right-to-left";
  // Where each part starts along the logotype, and how long it is.
  const iconFirst = direction === "left-to-right" || direction === "top-to-bottom";
  const [iconStart, iconEnd] = across ? [iconAt[0], iconAt[0] + iw] : [iconAt[1], iconAt[1] + ih];
  // Along a column, the phrase's line insets are space, not letters: the cut is at the middle of the space seen.
  const [nameStart, nameEnd] = across
    ? [nameAt[0], nameAt[0] + nw]
    : [nameAt[1] + insetTop, nameAt[1] + nh - insetBottom];
  const cut = iconFirst ? (iconEnd + nameStart) / 2 : (nameEnd + iconStart) / 2;
  const length = across ? whole.width : whole.height;
  const spans: Record<string, [number, number]> = iconFirst
    ? { icon: [0, cut], phrase: [cut, length] }
    : { phrase: [0, cut], icon: [cut, length] };
  // The whole's index and template list the phrase first, then the icon.
  const own = { phrase: 0, icon: 1 } as const;
  return (["icon", "phrase"] as const).map((part) => {
    const [start, end] = spans[part]!;
    const [x, y] = across ? [-start, 0] : [0, -start];
    const [width, height] = across ? [end - start, whole.height] : [whole.width, end - start];
    return [
      part,
      {
        ...whole,
        width,
        height,
        inset: [0, 0],
        index: [moved(index[own[part]]!, x, y)],
        template: [moved(template[own[part]]!, x, y), border(width, height)],
      },
    ];
  });
}

/**
 * Every logotype: the icon and the logotype's phrase (at every font and casing it is drawn in, scaled by
 * `phraseScale`, in `phrasePalette`), in every configured corner style, direction and color style, with the phrases
 * added to it, and on their backgrounds (by their icon's size with the `icon` placement), in its folder.
 *
 * @example
 * documents.push(...generateLogotype(design, settings, drawn, icon, background));
 */
export function generateLogotype(
  design: BrandDesign,
  settings: LogotypeSettings,
  phrases: DrawnPhrase[],
  icon: Input,
  background: Input,
): AssetDocument[] {
  const result: AssetDocument[] = [];
  for (const phrase of phrases.filter(({ settings: phraseSettings }) => phraseSettings.name === settings.phrase)) {
    result.push(...logotypes(design, settings, phrase, phrases, icon, background));
  }
  return result;
}

function logotypes(
  design: BrandDesign,
  settings: LogotypeSettings,
  phrase: DrawnPhrase,
  phrases: DrawnPhrase[],
  icon: Input,
  background: Input,
): AssetDocument[] {
  const { palette, gap } = settings;
  const added = settings.add ?? [];
  const phrasePalette = settings.phrasePalette ?? palette;
  const scale = settings.phraseScale ?? 1;
  const ownStyle = phraseStyle(design, phrase, phrasePalette);
  const result: AssetDocument[] = [];
  const addDocuments = (
    folder: string[],
    style: string,
    corner: string,
    direction: string,
    extra: (Backgrounds | undefined)[],
    layers: Layers,
  ) => {
    result.push(...writeDocuments(design, folder, style, layers, settings.exports));
    const placements: [string, string][] = [];
    for (const backgrounds of [settings.backgrounds, ...extra]) {
      for (const placement of selectCompositions(design, backgrounds, corner, style, direction)) {
        if (!placements.some((other) => same(other, placement))) placements.push(placement);
      }
    }
    for (const [backgroundCorner, canvas] of placements) {
      const onBackground = composeAsset(design, layers, "logotype", background, canvas, backgroundCorner, style);
      result.push(
        ...writeDocuments(
          design,
          compositionFolder(design, folder, canvas, backgroundCorner, style),
          style,
          onBackground,
          settings.exports,
        ),
      );
    }
  };
  for (const corner of settings.cornerStyles) {
    const radius = design.radius(corner);
    const iconIndex = applyCornerToArtwork(icon.index, radius);
    const iconTemplate = applyCornerToShapes(icon.template, radius, radius);
    const iconToken = design.token(palette);
    const own = icon.indexStyle
      .map(([key, value]): [string, string] => [
        key,
        value === iconToken ? design.paint(palette, icon.width, icon.height) : value,
      ])
      .filter((property) => !includes(ownStyle, property));
    for (const name of settings.directions) {
      const drawn = phrase.lines?.(ALIGN[name]!, phrasePalette) ?? phrase;
      const [iw, ih, nw, nh] = [icon.width, icon.height, drawn.width * scale, drawn.height * scale];
      const [insetTop, insetBottom] = (phrase.inset ?? [LINE_INSET, LINE_INSET]).map((inset) => inset * scale) as [
        number,
        number,
      ];
      let width: number, height: number, iconAt: [number, number], nameAt: [number, number];
      if (name === "left-to-right") {
        height = Math.max(ih, nh);
        width = iw + gap + nw;
        iconAt = [0, (height - ih) / 2];
        nameAt = [iw + gap, (height - nh) / 2];
      } else if (name === "right-to-left") {
        height = Math.max(ih, nh);
        width = nw + gap + iw;
        iconAt = [nw + gap, (height - ih) / 2];
        nameAt = [0, (height - nh) / 2];
      } else if (name === "top-to-bottom") {
        width = Math.max(iw, nw);
        height = ih + gap - insetTop + nh;
        iconAt = [(width - iw) / 2, 0];
        nameAt = [(width - nw) / 2, ih + gap - insetTop];
      } else if (name === "bottom-to-top") {
        width = Math.max(iw, nw);
        height = nh - insetBottom + gap + ih;
        iconAt = [(width - iw) / 2, nh - insetBottom + gap];
        nameAt = [(width - nw) / 2, 0];
      } else {
        throw new Error(`unknown logotype direction \`${name}\``);
      }
      const index = [group(phrase.settings.name, nameAt[0], nameAt[1], drawn.index, scale)];
      const iconTransform = translate(iconAt[0], iconAt[1]);
      if (iconIndex.length === 1) {
        const node = styled(iconIndex[0]!, own);
        index.push(iconTransform ? placed(node, iconTransform) : node);
      } else {
        const node = styled(element("g", iconTransform ? [["transform", iconTransform]] : []), own);
        node.attributes.push(["inkscape:label", "icon"]);
        index.push({ ...node, children: iconIndex });
      }
      const template = [
        group(phrase.settings.name, nameAt[0], nameAt[1], drawn.template, scale, true),
        group("icon", iconAt[0], iconAt[1], iconTemplate),
        element("rect", [
          ["x", "0"],
          ["y", "0"],
          ["width", writeNumber(width)],
          ["height", writeNumber(height)],
          ["rx", "0"],
          ["ry", "0"],
          ["inkscape:label", "border"],
        ]),
      ];
      const spacedTop = Math.min(iconAt[1], nameAt[1] + insetTop);
      const spacedBottom = Math.max(iconAt[1] + ih, nameAt[1] + nh - insetBottom);
      const alone: Layers = {
        namedView: icon.namedView,
        width,
        height,
        inset: [spacedTop, height - spacedBottom],
        indexStyle: ownStyle,
        index,
        guideStrokeWidth: "0.05",
        template,
        ...(settings.placement === "icon" && { fit: [icon.width, icon.height] as [number, number] }),
      };
      const parts = settings.parts
        ? cutParts(alone, name, iconAt, nameAt, [iw, ih], [nw, nh], [insetTop, insetBottom], index, template)
        : undefined;
      for (const style of settings.colorStyles) {
        const folder = [
          settings.folder ?? "logotype",
          name,
          ...phrase.item,
          phrase.direction,
          ...phrase.fonts,
          corner,
          style,
          palette,
        ];
        addDocuments(folder, style, corner, name, [], alone);
        for (const [part, layers] of parts ?? [])
          result.push(...writeDocuments(design, [...folder, "part", part], style, layers, { png: false }));
        for (const other of phrases.filter(
          (candidate) =>
            added.some((selection) => addedName(selection) === candidate.settings.name) &&
            candidate.settings.colorStyles.includes(style),
        )) {
          for (const addedPalette of other.settings.palettes.filter((candidate) =>
            added.some((selection) => selects(selection, other.settings.name, other.fonts, candidate)),
          )) {
            const addedFolder = [
              ...folder,
              "add",
              other.settings.name,
              ...other.item,
              other.direction,
              ...other.fonts,
              style,
              addedPalette,
            ];
            const layers = addPhrase(design, alone, name, other, addedPalette, settings.addGap);
            const extra = added
              .filter((selection) => selects(selection, other.settings.name, other.fonts, addedPalette))
              .flatMap((selection) => (typeof selection === "string" ? [] : [selection.backgrounds]));
            addDocuments(addedFolder, style, corner, name, extra, layers);
          }
        }
      }
    }
  }
  return result;
}
