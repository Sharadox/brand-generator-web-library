import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { DrawnLines, LineSpecification, LineVariant } from "@sharadox/brand-generator-web-library/line-write/type";
import type { PhraseLineText } from "@sharadox/brand-generator-web-library/phrase-read/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import type { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { writeTransform } from "@sharadox/brand-generator-web-library/brand-design";
import { LINE_HEIGHT, LINE_INSET } from "@sharadox/brand-generator-web-library/text-font";
import {
  applyCasing,
  placeText,
  textGuides,
  textLayerStyle,
  writeText,
} from "@sharadox/brand-generator-web-library/text-write";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/**
 * The lines of a multi-line phrase in one variant: each line's text in its casing, and its typeface, weight, palette,
 * size, letter spacing, line height and gap (its own, else the phrase's, else the variant's or the default).
 *
 * @example
 * specifyLines(phrase.lines!, phrase.settings, { typeface: "serif", weight: "text", casing: "text", palette: "foreground" });
 */
export function specifyLines(
  lines: PhraseLineText[],
  settings: PhraseSettings,
  variant: LineVariant,
): LineSpecification[] {
  return lines.map(({ text, style }) => ({
    text: applyCasing(text, style.casing ?? variant.casing),
    typeface: style.typeface ?? variant.typeface,
    weight: style.weight ?? variant.weight,
    palette: style.palette ?? variant.palette,
    size: style.size ?? 1,
    letterSpacing: style.letterSpacing ?? settings.letterSpacing ?? 0,
    lineHeight: style.lineHeight ?? settings.lineHeight ?? LINE_HEIGHT,
    gap: style.gap ?? 0,
  }));
}

const fontProperties = (style: [string, string][]) => style.filter(([key]) => key.startsWith("font-"));

/**
 * A multi-line phrase's artwork and guides: each line a group (`line`) moved to its place and scaled by its size, the
 * lines stacked from the first text box's top, each taking its line height (the text box centered in it) after its
 * gap, and lined up at the `start`, `center` or `end`. A line in another font gets the whole font trio; a line in
 * another palette, or in one with a gradient, gets its fill (a gradient over the line's own box, its letters baked).
 *
 * @example
 * writeLines(design, specifyLines(phrase.lines!, phrase.settings, variant), variant, font, "description", "start");
 */
export function writeLines(
  design: BrandDesign,
  lines: LineSpecification[],
  variant: LineVariant,
  font: (typeface: string, weight: string) => TextFont,
  label: string,
  align: string,
): DrawnLines {
  const base = textLayerStyle(design, variant.typeface, variant.weight, variant.palette);
  const baseFont = fontProperties(base);
  let top = 0;
  const placed = lines.map((line, index) => {
    const loaded = font(line.typeface, line.weight);
    const layout = loaded.layout(line.text, line.letterSpacing);
    if (index > 0) top += line.gap;
    const y = top + ((line.lineHeight - LINE_HEIGHT) * line.size) / 2;
    top += line.lineHeight * line.size;
    return { line, loaded, layout, y };
  });
  const shift = -placed[0]!.y;
  const width = Math.max(...placed.map(({ line, layout }) => layout.width * line.size));
  const last = placed.at(-1)!;
  const height = last.y + shift + LINE_HEIGHT * last.line.size;
  const index: XmlNode[] = [];
  const template: XmlNode[] = [];
  for (const { line, loaded, layout, y } of placed) {
    const lineWidth = layout.width * line.size;
    const x = align === "center" ? (width - lineWidth) / 2 : align === "end" ? width - lineWidth : 0;
    const transform = writeTransform({ x, y: y + shift, scale: line.size });
    const gradient = design.hasGradient(line.palette);
    const style: [string, string][] = [];
    const ownFont = fontProperties(textLayerStyle(design, line.typeface, line.weight, line.palette));
    if (writeStyle(ownFont) !== writeStyle(baseFont)) {
      style.push(...ownFont);
      if (baseFont.some(([key]) => key === "font-style") && !ownFont.some(([key]) => key === "font-style")) {
        style.splice(1, 0, ["font-style", "normal"]);
      }
    }
    if (gradient) style.push(["fill", `{${line.palette} 0 0 ${writeNumber(layout.width)} ${LINE_HEIGHT}}`]);
    else if (line.palette !== variant.palette) style.push(["fill", design.token(line.palette)]);
    const attributes: [string, string][] = [["transform", transform]];
    if (style.length) attributes.push(["style", writeStyle(style)]);
    attributes.push(["inkscape:label", "line"]);
    const text = writeText(loaded, layout, placeText(layout, "left-to-right", false), line.text, label, {
      baked: gradient,
      letterSpacing: line.letterSpacing,
    });
    index.push(element("g", attributes, text));
    const guides: [string, string][] = [["transform", transform]];
    if (line.size !== 1) guides.push(["style", writeStyle([["stroke-width", writeNumber(0.05 / line.size)]])]);
    guides.push(["inkscape:label", "line"]);
    template.push(element("g", guides, textGuides(layout.width)));
  }
  template.push(
    element("rect", [
      ["x", "0"],
      ["y", "0"],
      ["width", writeNumber(width)],
      ["height", writeNumber(height)],
      ["rx", "0"],
      ["ry", "0"],
      ["inkscape:label", "border"],
    ]),
  );
  return {
    index,
    template,
    width,
    height,
    inset: [LINE_INSET * placed[0]!.line.size, LINE_INSET * last.line.size],
  };
}
