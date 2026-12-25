import type { Layout } from "@sharadox/brand-generator-web-library/text-font/type";
import type { TextPlacement } from "@sharadox/brand-generator-web-library/text-write/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import type { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { BASELINE, FONT_SIZE, LINE_HEIGHT } from "@sharadox/brand-generator-web-library/text-font";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** Characters without a case, named by their folder (a character can't always be a folder name). */
export const NAMED_CHARACTERS: Record<string, string> = {
  ".": "full-stop",
  "@": "at-sign",
  "&": "ampersand",
  "·": "middle-dot",
  "+": "plus-sign",
  "/": "solidus",
};

/**
 * The folder of a character and its casing folder, if it has one: a letter's folder is the lowercase letter, its
 * casing folder picks the case; named characters have none.
 *
 * @example
 * characterFolder("S"); // ["s", "uppercase"]
 * characterFolder("@"); // ["at-sign", undefined]
 * characterFolder("7"); // ["7", undefined]
 */
export function characterFolder(character: string): [string, string | undefined] {
  const named = NAMED_CHARACTERS[character];
  if (named !== undefined) return [named, undefined];
  if (/^\p{Nd}$/u.test(character)) return [character, undefined];
  if (!/^\p{Alphabetic}$/u.test(character)) {
    throw new Error(`the generator has no folder name for the character \`${character}\``);
  }
  return [character.toLowerCase(), /^\p{Uppercase}$/u.test(character) ? "uppercase" : "lowercase"];
}

/**
 * The label of a character's path and text: the character, or its name.
 *
 * @example
 * characterLabel("."); // "full-stop"
 */
export function characterLabel(character: string): string {
  return NAMED_CHARACTERS[character] ?? character;
}

/**
 * The `index` layer style of a text: the font trio, the fill in a palette, no stroke.
 *
 * @example
 * textLayerStyle(design, "sans-serif", "emphasis", "brand"); // [["font-family", "Geist"], …]
 */
export function textLayerStyle(
  design: BrandDesign,
  typeface: string,
  weight: string,
  palette: string,
): [string, string][] {
  const { typefaces, weights } = design.configuration;
  const settings = typefaces.find(({ name }) => name === typeface)!;
  return [
    ["font-family", settings.family],
    ...(settings.style === undefined ? [] : [["font-style", settings.style] as [string, string]]),
    ["font-weight", String(weights.find(({ name }) => name === weight)!.value)],
    ["font-size", `${writeNumber(FONT_SIZE)}px`],
    ["fill", design.token(palette)],
    ["stroke", "none"],
    ["stroke-width", "0"],
  ];
}

const guideLine = (label: string, x1: string, y1: string, x2: string, y2: string) =>
  element(
    "g",
    [["inkscape:label", label]],
    [
      element("line", [
        ["x1", x1],
        ["y1", y1],
        ["x2", x2],
        ["y2", y2],
        ["style", "display: none"],
        ["inkscape:label", "index"],
      ]),
      element("path", [
        ["d", `M ${x1} ${y1} L ${x2} ${y2}`],
        ["inkscape:label", "index"],
      ]),
    ],
  );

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
 * The guides of a text line `width` wide: the down (baseline), center and up lines, then the border.
 *
 * @example
 * textGuides(12.364);
 */
export function textGuides(width: number): XmlNode[] {
  const x2 = writeNumber(width);
  const line = (label: string, y: number) => guideLine(label, "0", writeNumber(y), x2, writeNumber(y));
  return [
    element(
      "g",
      [["inkscape:label", "line"]],
      [
        line("horizontal-down", BASELINE),
        line("horizontal-center", LINE_HEIGHT / 2),
        line("horizontal-up", LINE_HEIGHT / 4),
      ],
    ),
    border(width, LINE_HEIGHT),
  ];
}

/**
 * Where each glyph goes in a text direction: `left-to-right` as shaped; `right-to-left` the same (mirrored when
 * `reversed`); `top-to-bottom` and `bottom-to-top` stack upright letters in a 32 wide column, one every 22
 * (`reversed` puts the first at the bottom).
 *
 * @example
 * placeText(layout, "left-to-right", false).width;
 */
export function placeText(layout: Layout, direction: string, reversed: boolean): TextPlacement {
  const { glyphs } = layout;
  const count = glyphs.length;
  if (direction === "left-to-right" || direction === "right-to-left") {
    return {
      at: glyphs.map((glyph) => [
        reversed && direction === "right-to-left" ? layout.width - glyph.position - glyph.inkWidth : glyph.position,
        0,
      ]),
      width: layout.width,
      height: LINE_HEIGHT,
      stacked: false,
    };
  }
  if (direction === "top-to-bottom" || direction === "bottom-to-top") {
    return {
      at: glyphs.map((glyph, index) => [
        (LINE_HEIGHT - glyph.inkWidth) / 2,
        FONT_SIZE * (reversed && direction === "bottom-to-top" ? count - 1 - index : index),
      ]),
      width: LINE_HEIGHT,
      height: FONT_SIZE * Math.max(count - 1, 0) + LINE_HEIGHT,
      stacked: true,
    };
  }
  throw new Error(`unknown text direction \`${direction}\``);
}

/**
 * The guides of a placed text: a line's, or a stacked column's center line and border.
 *
 * @example
 * placedGuides(placeText(layout, "top-to-bottom", false));
 */
export function placedGuides(placement: TextPlacement): XmlNode[] {
  if (!placement.stacked) return textGuides(placement.width);
  const x = writeNumber(placement.width / 2);
  const y2 = writeNumber(placement.height);
  return [
    element("g", [["inkscape:label", "column"]], [guideLine("vertical-center", x, "0", x, y2)]),
    border(placement.width, placement.height),
  ];
}

/**
 * A character's artwork: its hidden outline, then its editable text (moved left by its side bearing), and its ink width.
 *
 * @example
 * const { nodes, width } = writeCharacter(font, "S");
 */
export function writeCharacter(font: TextFont, character: string): { nodes: XmlNode[]; width: number } {
  const { glyphs } = font.layout(character);
  const [glyph] = glyphs;
  if (glyphs.length !== 1) throw new Error(`\`${character}\` is not exactly one glyph`);
  const label = characterLabel(character);
  return {
    nodes: [
      element("path", [
        ["d", glyph!.path],
        ["style", "display: none"],
        ["inkscape:label", label],
      ]),
      element(
        "text",
        [
          ["x", writeNumber(-glyph!.bearing)],
          ["y", writeNumber(BASELINE)],
          ["inkscape:label", label],
        ],
        [],
        character,
      ),
    ],
    width: glyph!.inkWidth,
  };
}

/**
 * A path's absolute commands moved by (x, y).
 *
 * @example
 * translatePath("M 0 0 L 1 2 Z", 10, 0); // "M 10 0 L 11 2 Z"
 */
export function translatePath(d: string, x: number, y: number): string {
  let axis = 0;
  return d
    .split(" ")
    .map((part) => {
      if (/^[A-Za-z]$/.test(part)) {
        axis = 0;
        return part;
      }
      const moved = Number(part) + (axis % 2 === 0 ? x : y);
      axis += 1;
      return writeNumber(moved);
    })
    .join(" ");
}

/** How a text is written besides its placement. */
export interface TextOptions {
  /** The letters' outlines in the text's own coordinates (no transform per letter), so one gradient spans them. */
  baked?: boolean;
  /** The letter spacing the layout was made with, in em, for the editable text. */
  letterSpacing?: number;
}

/**
 * A text's artwork built from its characters' artwork, each where the placement puts it: the hidden letters (last to
 * first), then the editable text, both labeled `label`.
 *
 * @example
 * writeText(font, layout, placeText(layout, "left-to-right", false), "Sharadox", "name");
 */
export function writeText(
  font: TextFont,
  layout: Layout,
  placement: TextPlacement,
  text: string,
  label: string,
  options: TextOptions = {},
): XmlNode[] {
  const letters: XmlNode[] = [];
  for (let index = layout.glyphs.length - 1; index >= 0; index--) {
    const glyph = layout.glyphs[index]!;
    const [x, y] = placement.at[index]!;
    const drawn = writeCharacter(font, glyph.character);
    if (Math.abs(drawn.width - glyph.inkWidth) >= 1e-9) {
      throw new Error(`\`${glyph.character}\` is drawn differently inside \`${text}\``);
    }
    const attributes: [string, string][] = [];
    let nodes = drawn.nodes;
    if (options.baked) {
      nodes = nodes.map((node) =>
        node.name === "path"
          ? {
              ...node,
              attributes: node.attributes.map(([key, value]) => [
                key,
                key === "d" ? translatePath(value, x, y) : value,
              ]),
            }
          : node,
      );
    } else if (x !== 0 || y !== 0) attributes.push(["transform", `translate(${writeNumber(x)} ${writeNumber(y)})`]);
    attributes.push(["inkscape:label", characterLabel(glyph.character)]);
    letters.push(element("g", attributes, nodes));
  }
  const linear = placement.at.every(([x, y], index) => y === 0 && x === layout.glyphs[index]!.position);
  const list = (values: number[]) => values.map(writeNumber).join(" ");
  const attributes: [string, string][] = linear
    ? [
        ["x", writeNumber(-layout.glyphs[0]!.bearing)],
        ["y", writeNumber(BASELINE)],
      ]
    : [
        ["x", list(layout.glyphs.map((glyph, index) => placement.at[index]![0] - glyph.bearing))],
        ["y", list(placement.at.map(([, y]) => y + BASELINE))],
      ];
  const style: [string, string][] = [];
  if (font.joins(text)) style.push(["font-variant-ligatures", "none"]);
  if (options.letterSpacing) style.push(["letter-spacing", `${writeNumber(options.letterSpacing * FONT_SIZE)}px`]);
  if (style.length) attributes.push(["style", writeStyle(style)]);
  attributes.push(["inkscape:label", label]);
  return [
    element(
      "g",
      [
        ["style", "display: none"],
        ["inkscape:label", label],
      ],
      letters,
    ),
    element("text", attributes, [], text),
  ];
}

/**
 * The input (title case, no full stop) in a casing: `lowercase`, `uppercase`, `text` (sentence case with a full
 * stop) or `emphasis` (as written).
 *
 * @example
 * applyCasing("Technologies That Simplify the World", "text"); // "Technologies that simplify the world."
 */
export function applyCasing(value: string, casing: string): string {
  if (casing === "lowercase") return value.toLowerCase();
  if (casing === "uppercase") return value.toUpperCase();
  if (casing === "text") {
    const [first, ...rest] = [...value];
    return first === undefined ? "" : first.toUpperCase() + rest.join("").toLowerCase() + ".";
  }
  if (casing === "emphasis") return value;
  throw new Error(`unknown casing \`${casing}\``);
}
