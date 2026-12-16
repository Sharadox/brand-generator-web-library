import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { LabeledSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { LabeledPhrase } from "@sharadox/brand-generator-web-library/label-generate/type";
import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import type { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { composeAsset, selectCompositions } from "@sharadox/brand-generator-web-library/asset-compose";
import { compositionFolder } from "@sharadox/brand-generator-web-library/background-generate";
import { encodeQrCode } from "@sharadox/brand-generator-web-library/qr-code-encode";
import { traceQrCode, writeCodePath } from "@sharadox/brand-generator-web-library/qr-code-trace";
import { LINE_HEIGHT, LINE_INSET } from "@sharadox/brand-generator-web-library/text-font";
import { placeText, textGuides, textLayerStyle, writeText } from "@sharadox/brand-generator-web-library/text-write";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";

type Point = [number, number];

/** The text after the last `@` (a domain). */
const domain = (text: string) => {
  const at = text.lastIndexOf("@");
  return at < 0 ? text : text.slice(at + 1);
};

/** Rust's `f64::round`: halves away from zero. */
const round = (value: number) => Math.sign(value) * Math.round(Math.abs(value));

const same = (a: readonly [string, string], b: readonly [string, string]) => a[0] === b[0] && a[1] === b[1];

/**
 * The QR contents of the labels (none for a text label), their error correction, and their version: the largest any
 * of them needs, so every code has the same size.
 *
 * @example
 * labelCodes(settings, "contact@sharadox.com"); // [["https://sharadox.com", "mailto:contact@sharadox.com"], "L", 2]
 */
export function labelCodes(
  settings: LabeledSettings,
  text: string,
): [(string | undefined)[], QrErrorCorrection, number | undefined] {
  const contents = settings.labels.map((label) =>
    label.qr === undefined ? undefined : label.qr.replaceAll("{whole}", text).replaceAll("{domain}", domain(text)),
  );
  const level = (settings.qr?.errorCorrection ?? "M") as QrErrorCorrection;
  let version: number | undefined;
  for (const content of contents) {
    if (content === undefined) continue;
    const found = encodeQrCode(content, level).version;
    if (version === undefined || found > version) version = found;
  }
  return [contents, level, version];
}

/** How a straight run of the line ends: a full dash of its own (`flush`), or half of a node's dash (`shared`). */
type End = "flush" | "shared";

/**
 * The dashes of a straight run between its end dashes, spaced evenly: as many as fit with gaps closest to `target`.
 *
 * @example
 * writeDashes([0, 0], [16, 0], "shared", "shared", 2, 2);
 */
export function writeDashes(from: Point, to: Point, first: End, last: End, dash: number, target: number): Point[][] {
  const length = Math.sqrt((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1]));
  const at = (distance: number): Point => {
    const ratio = distance / length;
    return [from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio];
  };
  const taken = (end: End) => (end === "flush" ? dash : dash / 2);
  const result: Point[][] = [];
  if (first === "flush") result.push([at(0), at(dash)]);
  if (last === "flush") result.push([at(length - dash), at(length)]);
  const free = length - taken(first) - taken(last);
  const count = Math.max(round((free - target) / (dash + target)), 0);
  const gap = (free - count * dash) / (count + 1);
  let distance = taken(first);
  for (let index = 0; index < count; index++) {
    distance += gap;
    result.push([at(distance), at(distance + dash)]);
    distance += dash;
  }
  return result;
}

/** Moves every `x y` point of a path written with `M`/`L` by (dx, dy). */
function shift(path: string, dx: number, dy: number): string {
  const parts: string[] = [];
  const numbers: number[] = [];
  for (const part of path.split(" ")) {
    const value = readNumber(part);
    if (value === undefined) {
      parts.push(part);
      continue;
    }
    numbers.push(value);
    if (numbers.length === 2) {
      parts.push(writeNumber(numbers[0]! + dx), writeNumber(numbers[1]! + dy));
      numbers.length = 0;
    }
  }
  return parts.join(" ");
}

const rect = (x: number, y: number, width: number, height: number, radius: number, rest: [string, string][]) =>
  element("rect", [
    ["x", writeNumber(x)],
    ["y", writeNumber(y)],
    ["width", writeNumber(width)],
    ["height", writeNumber(height)],
    ["rx", writeNumber(radius)],
    ["ry", writeNumber(radius)],
    ...rest,
  ]);

/** The chip or box style: no fill (or the fill at its opacity), the label palette's border at its opacity. */
function chipStyle(design: BrandDesign, settings: LabeledSettings, contentPalette: string): [string, string][] {
  const palette = settings.palette;
  const style: [string, string][] = [];
  if (settings.fillOpacity === undefined) style.push(["fill", "none"]);
  else {
    if (palette !== contentPalette) style.push(["fill", design.token(palette)]);
    style.push(["fill-opacity", writeNumber(settings.fillOpacity)]);
  }
  style.push(["stroke", design.token(palette)]);
  if (settings.borderOpacity !== 1) style.push(["stroke-opacity", writeNumber(settings.borderOpacity)]);
  style.push(["stroke-width", writeNumber(settings.borderWidth)]);
  return style;
}

/**
 * The labels' QR codes as assets of their own (`<label>/<folder>/<code|box>/<corner>/<color style>/<palette>`), for
 * every labeled corner style: `code` alone at its drawing size, `box` in its box with the labels' padding, border
 * and radii; and on their configured backgrounds.
 *
 * @example
 * documents.push(...generateQrCodes(design, labeled, "contact@sharadox.com", background));
 */
export function generateQrCodes(
  design: BrandDesign,
  settings: LabeledSettings,
  text: string,
  background: Input,
): AssetDocument[] {
  const qr = settings.qr;
  const assets = qr?.assets;
  if (!qr || !assets) return [];
  const [contents, level, version] = labelCodes(settings, text);
  const palette = qr.palette;
  const boxStyle = chipStyle(design, settings, palette);
  const guide = (x: number, side: number, radius: number, name: string) =>
    rect(x, x, side, side, radius, [["inkscape:label", name]]);
  const size = qr.code + 2 * qr.padding;
  const result: AssetDocument[] = [];
  settings.labels.forEach((label, position) => {
    const content = contents[position];
    if (content === undefined) return;
    const name = label.text.toLowerCase();
    for (const corner of Object.keys(settings.radii).sort()) {
      const fraction = qr.moduleRadii[corner] ?? 0;
      const boxRadius = qr.boxRadii[corner] ?? 0;
      for (const kind of assets.kinds) {
        let start: number, codeStart: number, side: number;
        if (kind === "code") [start, codeStart, side] = [0, 0, qr.code];
        else if (kind === "box") {
          const half = settings.borderWidth / 2;
          [start, codeStart, side] = [half, half + qr.padding, size + 2 * half];
        } else throw new Error(`unknown QR asset kind \`${kind}\``);
        const { outlines, module } = traceQrCode(content, version!, level, qr.code, [codeStart, codeStart]);
        const code = element("path", [
          ["d", writeCodePath(outlines, 0, 0, fraction * module)],
          ["inkscape:label", "code"],
        ]);
        const codeGuide = guide(codeStart, qr.code, 0, "code");
        const boxed = kind === "box";
        const index = boxed ? [rect(start, start, size, size, boxRadius, [["inkscape:label", "box"]]), code] : [code];
        if (boxed) {
          const box = index[0]!;
          box.attributes.push(["style", writeStyle(boxStyle)]);
        }
        const template = boxed ? [guide(start, size, boxRadius, "box"), codeGuide] : [codeGuide];
        template.push(guide(0, side, 0, "border"));
        const layers: Layers = {
          namedView: background.namedView,
          width: side,
          height: side,
          inset: [0, 0],
          indexStyle: [
            ["fill", design.token(palette)],
            ["stroke", "none"],
            ["stroke-width", "0"],
          ],
          index,
          guideStrokeWidth: "0.05",
          template,
        };
        for (const style of assets.colorStyles) {
          const folder = [name, assets.folder, kind, corner, style, palette];
          result.push(...writeDocuments(design, folder, style, layers, assets.exports));
          for (const [backgroundCorner, canvas] of selectCompositions(design, assets.backgrounds, corner, style)) {
            const onBackground = composeAsset(
              design,
              layers,
              assets.folder,
              background,
              canvas,
              backgroundCorner,
              style,
            );
            result.push(
              ...writeDocuments(
                design,
                compositionFolder(design, folder, canvas, backgroundCorner, style),
                style,
                onBackground,
                assets.exports,
              ),
            );
          }
        }
      }
    }
  });
  return result;
}

interface Label {
  line: string;
  /** x, y, width and height of the chip (or the QR box). */
  chip: [number, number, number, number];
  label: string;
  content: { nodes: XmlNode[] } | { outlines: Point[][]; module: number };
}

/** The extent of the text a label marks: from its first character's ink start to its last one's ink end. */
function extent(phrase: LabeledPhrase, name: string): [number, number] {
  const { glyphs } = phrase.layout;
  const characters = [...phrase.text];
  if (glyphs.length !== characters.length) throw new Error(`\`${phrase.text}\` is not one glyph per character`);
  let first: number;
  if (name === "whole") first = 0;
  else if (name === "domain") {
    const at = characters.lastIndexOf("@");
    if (at < 0) throw new Error(`\`${phrase.text}\` has no \`@\` for a domain`);
    first = at + 1;
  } else throw new Error(`unknown label extent \`${name}\``);
  const last = glyphs.at(-1)!;
  return [glyphs[first]!.position, last.position + last.inkWidth];
}

/**
 * A phrase with its labels: each marks an extent of the text with a dashed line ending at a chip (its text, or a QR
 * code in a box), in every labeled corner style and color style (`…/<palette>/add/<folder>/<corner>/<color
 * style>/<label palette>`), and on its configured backgrounds.
 *
 * @example
 * documents.push(...generateLabels(design, labeled, phrase, labelFont, background));
 */
export function generateLabels(
  design: BrandDesign,
  settings: LabeledSettings,
  phrase: LabeledPhrase,
  textFont: TextFont,
  background: Input,
): AssetDocument[] {
  const { gap } = settings;
  const [contents, level, version] = labelCodes(settings, phrase.text);
  const qr = settings.qr;
  const labels: Label[] = settings.labels.map((label, position) => {
    const content = contents[position];
    const [start, end] = extent(phrase, label.extent);
    let edge: number, out: number;
    if (label.side === "bottom") [edge, out] = [LINE_HEIGHT, 1];
    else if (label.side === "top") [edge, out] = [0, -1];
    else throw new Error(`unknown label side \`${label.side}\``);
    const across = edge + out * gap;
    const middle = (start + end) / 2;
    const reach = edge + out * 2 * gap;
    const layout = textFont.layout(label.text);
    const { scale } = settings;
    const [width, chipHeight] =
      content !== undefined && qr
        ? [qr.display + 2 * qr.padding, qr.display + 2 * qr.padding]
        : [layout.width * scale + 2 * settings.padding, LINE_HEIGHT * scale];
    const top = out > 0 ? reach + gap : reach - gap - chipHeight;
    const { dash } = settings.line;
    const half = dash / 2;
    const target = settings.line.gap;
    const lines: Point[][] = [
      [
        [start, across - out * half],
        [start, across],
        [start + half, across],
      ],
      [
        [end, across - out * half],
        [end, across],
        [end - half, across],
      ],
      [
        [middle - half, across],
        [middle + half, across],
      ],
      [
        [middle, across],
        [middle, across + out * half],
      ],
    ];
    const runs: [Point, Point, End, End][] = [
      [[start, edge], [start, across], "flush", "shared"],
      [[end, edge], [end, across], "flush", "shared"],
      [[start, across], [middle, across], "shared", "shared"],
      [[middle, across], [end, across], "shared", "shared"],
      [[middle, across], [middle, reach], "shared", "flush"],
    ];
    for (const [from, to, first, last] of runs) lines.push(...writeDashes(from, to, first, last, dash, target));
    const line = lines
      .map((points) =>
        points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${writeNumber(x)} ${writeNumber(y)}`).join(" "),
      )
      .join(" ");
    let drawn: Label["content"];
    if (content === undefined) {
      drawn = { nodes: writeText(textFont, layout, placeText(layout, "left-to-right", false), label.text, label.text) };
    } else {
      if (!qr) throw new Error("a label QR needs `qr`");
      drawn = traceQrCode(content, version!, level, qr.display, [middle - qr.display / 2, top + qr.padding]);
    }
    return {
      line,
      chip: [middle - width / 2, top, width, chipHeight],
      label: label.text.toLowerCase(),
      content: drawn,
    };
  });

  const half = Math.max(settings.line.width, settings.borderWidth) / 2;
  let left = 0;
  let right = phrase.layout.width;
  let up = 0;
  let down = LINE_HEIGHT;
  let spacedUp = LINE_INSET;
  let spacedDown = LINE_HEIGHT - LINE_INSET;
  for (const { chip } of labels) {
    spacedUp = Math.min(spacedUp, chip[1] - half);
    spacedDown = Math.max(spacedDown, chip[1] + chip[3] + half);
  }
  for (const { chip } of labels) {
    const [x, y, width, height] = chip;
    left = Math.min(left, x - half);
    right = Math.max(right, x + width + half);
    up = Math.min(up, y - half);
    down = Math.max(down, y + height + half);
  }
  const [dx, dy] = [-left, -up];
  const [width, height] = [right - left, down - up];
  const translate = (x: number, y: number) => `translate(${writeNumber(x + dx)} ${writeNumber(y + dy)})`;
  const lineProperties: [string, string][] = [
    ["fill", "none"],
    ["stroke", design.token(settings.line.palette)],
  ];
  if (settings.line.opacity !== undefined) lineProperties.push(["stroke-opacity", writeNumber(settings.line.opacity)]);
  lineProperties.push(["stroke-width", writeNumber(settings.line.width)]);
  const lineStyle = writeStyle(lineProperties);
  const palette = settings.palette;
  const result: AssetDocument[] = [];
  for (const corner of Object.keys(settings.radii).sort()) {
    const radius = settings.radii[corner]!;
    for (const phrasePalette of phrase.palettes) {
      const phraseStyle = textLayerStyle(design, phrase.fonts[0], phrase.fonts[1], phrasePalette).map(
        ([key, value]): [string, string] => [
          key,
          key === "fill" ? design.paint(phrasePalette, phrase.layout.width, LINE_HEIGHT) : value,
        ],
      );
      let textStyle = textLayerStyle(design, settings.typeface, settings.weight, palette).filter(
        ([key, value]) =>
          key.startsWith("font-") || (key === "fill" && !phraseStyle.some((other) => same(other, [key, value]))),
      );
      const fontDiffers = textStyle.some(
        (property) => property[0].startsWith("font-") && !phraseStyle.some((other) => same(other, property)),
      );
      if (!fontDiffers) textStyle = textStyle.filter(([key]) => !key.startsWith("font-"));
      const chipProperties = chipStyle(design, settings, phrasePalette);
      const index = [
        element(
          "g",
          [
            ["transform", translate(0, 0)],
            ["inkscape:label", phrase.label],
          ],
          phrase.index,
        ),
      ];
      const template = [
        element(
          "g",
          [
            ["transform", translate(0, 0)],
            ["inkscape:label", phrase.label],
          ],
          textGuides(phrase.layout.width),
        ),
      ];
      for (const label of labels) {
        const [x, y, chipWidth, chipHeight] = label.chip;
        const { scale } = settings;
        const scaled = (atX: number, atY: number) => `${translate(atX, atY)} scale(${writeNumber(scale)})`;
        const line = element("path", [
          ["d", shift(label.line, dx, dy)],
          ["style", lineStyle],
          ["inkscape:label", "line"],
        ]);
        const chip = (chipRadius: number, name: string) =>
          rect(x + dx, y + dy, chipWidth, chipHeight, chipRadius, [
            ["style", writeStyle(chipProperties)],
            ["inkscape:label", name],
          ]);
        const groupAttributes: [string, string][] = [["inkscape:label", `${label.label}-label`]];
        if ("nodes" in label.content) {
          const textAttributes: [string, string][] = [["transform", scaled(x + settings.padding, y)]];
          if (textStyle.length) textAttributes.push(["style", writeStyle(textStyle)]);
          textAttributes.push(["inkscape:label", "text"]);
          index.push(
            element("g", groupAttributes, [
              line,
              chip(radius * scale, "chip"),
              element("g", textAttributes, label.content.nodes),
            ]),
          );
          template.push(
            element(
              "g",
              [
                ["transform", scaled(x, y)],
                ["style", writeStyle([["stroke-width", writeNumber(0.05 / scale)]])],
                ["inkscape:label", `${label.label}-label`],
              ],
              textGuides(chipWidth / scale),
            ),
          );
        } else {
          const qrSettings = qr!;
          const fraction = qrSettings.moduleRadii[corner] ?? 0;
          const codeAttributes: [string, string][] = [
            ["d", writeCodePath(label.content.outlines, dx, dy, fraction * label.content.module)],
          ];
          if (qrSettings.palette !== phrasePalette)
            codeAttributes.push(["style", writeStyle([["fill", design.token(qrSettings.palette)]])]);
          codeAttributes.push(["inkscape:label", "code"]);
          const boxRadius = qrSettings.boxRadii[corner] ?? 0;
          index.push(element("g", groupAttributes, [line, chip(boxRadius, "box"), element("path", codeAttributes)]));
          const inset = qrSettings.padding;
          template.push(
            element(
              "g",
              [["inkscape:label", `${label.label}-label`]],
              [
                rect(x + dx, y + dy, chipWidth, chipHeight, boxRadius, [["inkscape:label", "box"]]),
                rect(x + inset + dx, y + inset + dy, qrSettings.display, qrSettings.display, 0, [
                  ["inkscape:label", "code"],
                ]),
              ],
            ),
          );
        }
      }
      template.push(rect(0, 0, width, height, 0, [["inkscape:label", "border"]]));
      const layers: Layers = {
        namedView: background.namedView,
        width,
        height,
        inset: [spacedUp - up, down - spacedDown],
        indexStyle: phraseStyle,
        index,
        guideStrokeWidth: "0.05",
        template,
      };
      for (const style of settings.colorStyles) {
        const folder = [
          ...phrase.item,
          phrase.direction,
          ...phrase.fonts,
          style,
          phrasePalette,
          "add",
          settings.folder,
          corner,
          style,
          palette,
        ];
        result.push(...writeDocuments(design, folder, style, layers, settings.exports));
        for (const [backgroundCorner, canvas] of selectCompositions(design, settings.backgrounds, corner, style)) {
          const onBackground = composeAsset(
            design,
            layers,
            settings.folder,
            background,
            canvas,
            backgroundCorner,
            style,
          );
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
      }
    }
  }
  return result;
}
