import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Exports } from "@sharadox/brand-generator-web-library/configuration/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** The 3 variants of every asset folder: artwork only, guides only (`template`), both (`add/template`). */
export const VARIANTS = [[], ["template"], ["add", "template"]] as const;

const hidden = (visible: boolean, properties: [string, string][]) =>
  writeStyle(visible ? properties : [["display", "none"], ...properties]);

/**
 * The `inkscape.svg` tree of one variant (its folder, from `VARIANTS`): the root, the editor settings, the `index`
 * layer (the artwork) and the locked `template` group (the guides).
 *
 * @example
 * const tree = writeSkeleton(design, layers, ["template"]);
 */
export function writeSkeleton(design: BrandDesign, layers: Layers, variant: readonly string[]): XmlNode {
  const isTemplate = variant.length === 1;
  const isIndex = variant.length === 0;
  const { guide, editor } = design.configuration;
  const index = element(
    "g",
    [
      ["style", hidden(!isTemplate, layers.indexStyle)],
      ["inkscape:groupmode", "layer"],
      ["inkscape:label", "index"],
      ["inkscape:highlight-color", design.token(editor.grid)],
    ],
    structuredClone(layers.index),
  );
  const template = element(
    "g",
    [
      [
        "style",
        hidden(!isIndex, [
          ["fill", "none"],
          ["stroke", guide],
          ["stroke-width", layers.guideStrokeWidth],
        ]),
      ],
      ["inkscape:label", "template"],
      ["inkscape:highlight-color", guide],
      ["sodipodi:insensitive", "true"],
    ],
    structuredClone(layers.template),
  );
  return element(
    "svg",
    [
      ["xmlns", "http://www.w3.org/2000/svg"],
      ["viewBox", `0 0 ${writeNumber(layers.width)} ${writeNumber(layers.height)}`],
      ["xmlns:inkscape", "http://www.inkscape.org/namespaces/inkscape"],
      ["xmlns:sodipodi", "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"],
    ],
    [structuredClone(layers.namedView), index, template],
  );
}

/**
 * The 3 variant documents of one asset folder.
 *
 * @example
 * documents.push(...writeDocuments(design, ["icon", "square", "black", "brand"], "black", layers, exports));
 */
export function writeDocuments(
  design: BrandDesign,
  folder: string[],
  style: string,
  layers: Layers,
  exports: Exports,
): AssetDocument[] {
  return VARIANTS.map((variant) => ({
    folder: [...folder, ...variant],
    style,
    tree: writeSkeleton(design, layers, variant),
    width: layers.width,
    height: layers.height,
    exports,
  }));
}
