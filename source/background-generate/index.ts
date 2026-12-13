import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";
import { attributeOf } from "@sharadox/brand-generator-web-library/xml-node";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/**
 * The background fitted to the canvas of an asset of the given size, in a corner style: every rect covering the
 * whole input covers the whole canvas, a circle centered on a square input keeps its share of the side (square
 * canvases only). Its corner radius is the corner style's × the scale the background's own asset (the input minus
 * its padding) has on that canvas, so every asset gets the same background.
 *
 * @example
 * const base = placeBackground(design, background, "1x1", "square", 32, 32);
 */
export function placeBackground(
  design: BrandDesign,
  input: Input,
  canvas: string,
  corner: string,
  assetWidth: number,
  assetHeight: number,
): Layers {
  const [width, height] = design.canvasSize(canvas, assetWidth, assetHeight);
  const { padding } = design.configuration;
  const radius =
    design.radius(corner) * design.canvasPlacement(canvas, input.width - 2 * padding, input.height - 2 * padding).scale;
  const fit = (nodes: XmlNode[]) => nodes.flatMap((node) => fitted(node, input, width, height) ?? []);
  return {
    namedView: input.namedView,
    width,
    height,
    inset: [0, 0],
    indexStyle: input.indexStyle,
    index: applyCornerToShapes(fit(input.index), design.radius(corner), radius),
    guideStrokeWidth: design.guideStrokeWidth(canvas),
    template: fit(input.template),
  };
}

function fitted(node: XmlNode, input: Input, width: number, height: number): XmlNode | undefined {
  const value = (key: string) => {
    const text = attributeOf(node, key);
    const number = text === undefined ? undefined : readNumber(text);
    if (number === undefined) throw new Error(`the background input \`${node.name}\` has no \`${key}\``);
    return number;
  };
  const set = (updates: [string, number][]): XmlNode => ({
    ...node,
    attributes: node.attributes.map(([key, current]) => {
      const update = updates.find(([name]) => name === key);
      return [key, update ? writeNumber(update[1]) : current];
    }),
  });
  if (
    node.name === "rect" &&
    value("x") === 0 &&
    value("y") === 0 &&
    value("width") === input.width &&
    value("height") === input.height
  ) {
    return set([
      ["width", width],
      ["height", height],
    ]);
  }
  if (
    node.name === "circle" &&
    input.width === input.height &&
    value("cx") === input.width / 2 &&
    value("cy") === input.height / 2
  ) {
    if (width !== height) return undefined;
    return set([
      ["cx", width / 2],
      ["cy", height / 2],
      ["r", (value("r") / input.width) * width],
    ]);
  }
  throw new Error(`the generator cannot fit the background input \`${node.name}\` to a canvas`);
}

/**
 * The background alone, in its configured palette, corner styles, color styles and canvases.
 *
 * @example
 * documents.push(...generateBackground(design, background));
 */
export function generateBackground(design: BrandDesign, input: Input): AssetDocument[] {
  const settings = design.configuration.background;
  const { padding } = design.configuration;
  const [assetWidth, assetHeight] = [input.width - 2 * padding, input.height - 2 * padding];
  const result: AssetDocument[] = [];
  for (const corner of settings.cornerStyles) {
    for (const style of settings.colorStyles) {
      for (const canvas of design.canvases()) {
        if (!settings.canvases.includes(canvas)) continue;
        const layers = placeBackground(design, input, canvas, corner, assetWidth, assetHeight);
        const folder = ["background", ...design.canvasFolder(canvas), corner, style, settings.palette];
        result.push(...writeDocuments(design, folder, style, layers, settings.exports));
      }
    }
  }
  return result;
}

/**
 * The folder of an asset added to the background: `<asset>/add/background/[<canvas>/]<corner>/<color style>/<palette>`.
 *
 * @example
 * compositionFolder(design, ["icon", "square", "black", "brand"], "1x1", "square", "black");
 */
export function compositionFolder(
  design: BrandDesign,
  asset: string[],
  canvas: string,
  corner: string,
  style: string,
): string[] {
  return [
    ...asset,
    "add",
    "background",
    ...design.canvasFolder(canvas),
    corner,
    style,
    design.configuration.background.palette,
  ];
}
