import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { attributeOf } from "@sharadox/brand-generator-web-library/xml-node";
import { parseStyle } from "@sharadox/brand-generator-web-library/style-property";

/**
 * Finds and reads the input of an asset drawn in `palette`:
 * `<inputs>/<asset>/<sharp corner style>/<color style>/<palette>/add/template/inkscape.svg`, drawn in any color style
 * with colors of its own. Nothing when there is none; two (two color styles) are refused.
 *
 * @example
 * const icon = findInput(design, "source/generator/input", "icon", "brand");
 */
export function findInput(design: BrandDesign, inputs: string, asset: string, palette: string): Input | undefined {
  const found = design
    .drawableStyles()
    .map(
      (style) =>
        [style, join(inputs, asset, design.sharpCorner(), style, palette, "add/template/inkscape.svg")] as const,
    )
    .filter(([, path]) => existsSync(path));
  if (found.length > 1) throw new Error(`the \`${asset}\` input exists in more than one color style; keep one`);
  const [first] = found;
  if (!first) return undefined;
  return readInput(design, readFileSync(first[1], "utf8"), palette, first[0]);
}

/**
 * Reads an input drawing. Its colors become palette tokens: with the color style it is drawn in, `palette` first
 * (a color shared by several palettes becomes the asset's own), then the other palettes in order; without one (a
 * built-in default), every hex color of the `index` layer becomes `palette`'s token.
 *
 * @example
 * readInput(design, svgText, "background");
 */
export function readInput(design: BrandDesign, text: string, palette: string, style?: string): Input {
  const root = readXml(text);
  const viewBox = attributeOf(root, "viewBox");
  if (viewBox === undefined) throw new Error("the input has no viewBox");
  const [, , width, height] = viewBox.trim().split(/\s+/).map(Number);
  const group = (label: string) => {
    const found = root.children.find((node) => attributeOf(node, "inkscape:label") === label);
    if (!found) throw new Error(`the input has no \`${label}\` group`);
    return found;
  };
  const namedView = root.children.find((node) => node.name === "sodipodi:namedview");
  if (!namedView) throw new Error("the input has no sodipodi:namedview");
  const index = group("index");
  const palettes = [palette, ...design.configuration.palettes];
  return {
    width: width!,
    height: height!,
    namedView: tokenized(design, namedView),
    indexStyle: parseStyle(attributeOf(index, "style") ?? "")
      .filter(([property]) => property !== "display")
      .map(([property, value]) => {
        let token: string | undefined;
        if (style !== undefined) {
          const match = palettes.find((candidate) => design.hex(style, candidate) === value);
          token = match === undefined ? undefined : design.token(match);
        } else if (value.startsWith("#")) {
          token = design.token(palette);
        }
        return [property, token ?? value];
      }),
    index: index.children,
    template: group("template").children,
  };
}

/** Page and desk colors take the editor page palette; grid colors the grid palette. */
function tokenized(design: BrandDesign, node: XmlNode): XmlNode {
  const { editor } = design.configuration;
  return {
    ...node,
    attributes: node.attributes.map(([key, value]) => {
      if (key === "pagecolor" || key === "inkscape:deskcolor") return [key, design.token(editor.page)];
      if ((key === "color" || key === "empcolor") && node.name === "inkscape:grid")
        return [key, design.token(editor.grid)];
      return [key, value];
    }),
    children: node.children.map((child) => tokenized(design, child)),
  };
}
