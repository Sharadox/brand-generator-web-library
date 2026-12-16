import type { Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Backgrounds } from "@sharadox/brand-generator-web-library/configuration/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeTransform } from "@sharadox/brand-generator-web-library/brand-design";
import { placeBackground } from "@sharadox/brand-generator-web-library/background-generate";
import { attributeOf, element } from "@sharadox/brand-generator-web-library/xml-node";
import { parseStyle, writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

const same = (a: readonly [string, string], b: readonly [string, string]) => a[0] === b[0] && a[1] === b[1];

/**
 * The backgrounds (corner style, canvas) an asset in color style `style` is added to, as configured. `own` is the
 * asset's corner style (for a selection per corner style); `direction` the logotype's (for a selection of directions).
 *
 * @example
 * selectCompositions(design, settings.backgrounds, "rounded", "black"); // [["square", "padded"], ["square", "1x1"], …]
 */
export function selectCompositions(
  design: BrandDesign,
  backgrounds: Backgrounds | undefined,
  own: string | undefined,
  style: string,
  direction?: string,
): [string, string][] {
  if (!backgrounds) return [];
  if (backgrounds.directions && direction !== undefined && !backgrounds.directions.includes(direction)) return [];
  let corners: string[];
  if (Array.isArray(backgrounds.cornerStyles)) corners = backgrounds.cornerStyles;
  else {
    if (own === undefined) throw new Error("a per-corner selection needs a corner style");
    corners = backgrounds.cornerStyles[own] ?? [];
  }
  const canvases = design.canvases().filter((canvas) => {
    const selection = backgrounds.canvases[canvas];
    if (selection === undefined) return false;
    const styles = Array.isArray(selection) ? selection : selection.colorStyles;
    const directions = Array.isArray(selection) ? undefined : selection.directions;
    return (
      styles.includes(style) && (directions === undefined || direction === undefined || directions.includes(direction))
    );
  });
  return corners.flatMap((corner) => canvases.map((canvas): [string, string] => [corner, canvas]));
}

/**
 * Adds an asset to the background on a canvas (`add/background/…`): the background fitted to the canvas, the asset
 * placed by its spaced part (its insets skipped), its layer style the composition's, its guides before the
 * background's. On a print canvas the asset must stay in the safe area, translucent colors become the canvas's
 * translucent palette, and the cut line and safe area join the guides. An asset with a `fit` size is scaled as that
 * size would be, then centered (it must fit on the canvas). In a color style (`style`) with a photo on the canvas,
 * the photo comes with the background.
 *
 * @example
 * const onBackground = composeAsset(design, icon, "icon", background, "1x1", "square", "black");
 */
export function composeAsset(
  design: BrandDesign,
  asset: Layers,
  label: string,
  background: Input,
  canvas: string,
  corner: string,
  style?: string,
): Layers {
  const [top, bottom] = asset.inset;
  const spaced = asset.height - top - bottom;
  const base = placeBackground(design, background, canvas, corner, asset.width, spaced, style);
  let placement = design.canvasPlacement(canvas, asset.width, spaced);
  if (asset.fit && design.canvas(canvas)) {
    const { scale } = design.canvasPlacement(canvas, asset.fit[0], asset.fit[1]);
    placement = { x: (base.width - asset.width * scale) / 2, y: (base.height - spaced * scale) / 2, scale };
    if (placement.x < 0 || placement.y < 0) throw new Error(`the ${label} does not fit on \`${canvas}\``);
  }
  const transform = writeTransform({ ...placement, y: placement.y - top * placement.scale });
  const scaled = placement.scale !== 1;
  const print = design.canvas(canvas)?.print;
  if (print) {
    const margin = print.bleed + print.safe;
    if (!(placement.x >= margin - 1e-9 && placement.y >= margin - 1e-9)) {
      throw new Error(`the ${label} is outside the safe area of \`${canvas}\``);
    }
  }
  const assetIndex = print ? asset.index.map((node) => opaque(node, design.token(print.translucent))) : asset.index;
  const index: XmlNode[] = [];
  if (assetIndex.length) {
    const own = base.indexStyle.filter((property) => !asset.indexStyle.some((other) => same(property, other)));
    index.push(...base.index.map((node) => styled(node, own)));
    if (assetIndex.length === 1) index.push(placed(assetIndex[0]!, transform));
    else
      index.push(
        element(
          "g",
          [
            ["transform", transform],
            ["inkscape:label", label],
          ],
          assetIndex,
        ),
      );
  }
  const guideAttributes: [string, string][] = [["transform", transform]];
  if (scaled) guideAttributes.push(["style", writeStyle([["stroke-width", "0.05"]])]);
  guideAttributes.push(["inkscape:label", label]);
  const template = [element("g", guideAttributes, asset.template), ...base.template];
  if (print) {
    const found = template.findIndex((node) => attributeOf(node, "inkscape:label") === "border");
    const at = found < 0 ? template.length : found;
    for (const [name, inset] of [
      ["trim", print.bleed],
      ["safe", print.bleed + print.safe],
    ] as const) {
      template.splice(
        at,
        0,
        element("rect", [
          ["x", writeNumber(inset)],
          ["y", writeNumber(inset)],
          ["width", writeNumber(base.width - 2 * inset)],
          ["height", writeNumber(base.height - 2 * inset)],
          ["rx", "0"],
          ["ry", "0"],
          ["inkscape:label", name],
        ]),
      );
    }
  }
  return {
    namedView: asset.namedView,
    width: base.width,
    height: base.height,
    inset: [0, 0],
    indexStyle: asset.indexStyle,
    index,
    guideStrokeWidth: base.guideStrokeWidth,
    template,
  };
}

/** Print has no transparency: a translucent stroke or fill takes the translucent palette instead, opaque. */
function opaque(node: XmlNode, token: string): XmlNode {
  let attributes = node.attributes;
  const value = attributeOf(node, "style");
  if (value !== undefined) {
    const properties = parseStyle(value);
    for (const [paint, opacity] of [
      ["stroke", "stroke-opacity"],
      ["fill", "fill-opacity"],
    ] as const) {
      const position = properties.findIndex(([key]) => key === opacity);
      if (position < 0) continue;
      properties.splice(position, 1);
      const property = properties.find(([key]) => key === paint);
      if (property) property[1] = token;
      else properties.push([paint, token]);
    }
    if (properties.some(([key]) => key === "opacity"))
      throw new Error("print has no transparency: `opacity` is not supported");
    attributes = attributes.map(([key, current]) => [key, key === "style" ? writeStyle(properties) : current]);
  }
  return { ...node, attributes, children: node.children.map((child) => opaque(child, token)) };
}

/**
 * Adds a transform to a drawn element, keeping the attribute order: geometry, `transform`, `style`, then `inkscape:*`.
 *
 * @example
 * placed(element("path", [["d", "M 0 0"], ["inkscape:label", "icon"]]), "translate(16 16)");
 */
export function placed(node: XmlNode, transform: string): XmlNode {
  const attributes: [string, string][] = [];
  let added = false;
  for (const [key, value] of node.attributes) {
    if (!added && (key === "style" || key.includes(":"))) {
      attributes.push(["transform", transform]);
      added = true;
    }
    attributes.push([key, value]);
  }
  if (!added) attributes.push(["transform", transform]);
  return { ...node, attributes };
}

/**
 * Adds style properties to an element: merged into its `style`, or a new `style` before its `inkscape:*` attributes.
 *
 * @example
 * styled(rect, [["fill", "{background}"]]);
 */
export function styled(node: XmlNode, properties: [string, string][]): XmlNode {
  if (!properties.length) return node;
  const attributes: [string, string][] = [];
  let added = false;
  for (const [key, value] of node.attributes) {
    if (key === "style") {
      attributes.push(["style", writeStyle([...parseStyle(value), ...properties])]);
      added = true;
      continue;
    }
    if (!added && key.includes(":")) {
      attributes.push(["style", writeStyle(properties)]);
      added = true;
    }
    attributes.push([key, value]);
  }
  if (!added) attributes.push(["style", writeStyle(properties)]);
  return { ...node, attributes };
}
