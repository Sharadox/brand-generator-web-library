import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";
import { attributeOf, element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/**
 * The background fitted to the canvas of an asset of the given size, in a corner style: every rect covering the
 * whole input covers the whole canvas, a circle centered on a square input keeps its share of the side (square
 * canvases only). Its corner radius is the corner style's × the scale the background's own asset (the input minus
 * its padding) has on that canvas, so every asset gets the same background. A canvas with a radius rounds them to
 * it instead. In a color style with a photo on that canvas, the photo covers the canvas over the flat background,
 * under its overlays (each painting its own box), in a group (`photo`), clipped to a rounded canvas's corners.
 *
 * @example
 * const base = placeBackground(design, background, "1x1", "square", 32, 32, "black");
 */
export function placeBackground(
  design: BrandDesign,
  input: Input,
  canvas: string,
  corner: string,
  assetWidth: number,
  assetHeight: number,
  style?: string,
): Layers {
  const [width, height] = design.canvasSize(canvas, assetWidth, assetHeight);
  const { padding } = design.configuration;
  const canvasRadius = design.canvas(canvas)?.radius;
  const radius =
    canvasRadius ??
    design.radius(corner) * design.canvasPlacement(canvas, input.width - 2 * padding, input.height - 2 * padding).scale;
  const fit = (nodes: XmlNode[]) => nodes.flatMap((node) => fitted(node, input, width, height) ?? []);
  const index = applyCornerToShapes(fit(input.index), canvasRadius ?? design.radius(corner), radius);
  const photo = design.configuration.background.photos?.find(
    (candidate) => candidate.colorStyle === style && candidate.canvas === canvas,
  );
  if (photo) {
    const href = input.photos?.get(`${style} ${canvas}`);
    if (href === undefined) throw new Error(`the photo of \`${canvas}\` in \`${style}\` was not read`);
    const box = (x: number, y: number, w: number, h: number, more: [string, string][] = []) =>
      element("rect", [
        ["x", writeNumber(x)],
        ["y", writeNumber(y)],
        ["width", writeNumber(w)],
        ["height", writeNumber(h)],
        ["rx", writeNumber(canvasRadius !== undefined && !more.length ? canvasRadius : 0)],
        ["ry", writeNumber(canvasRadius !== undefined && !more.length ? canvasRadius : 0)],
        ...more,
      ]);
    const children: XmlNode[] = [
      element("image", [
        ["x", "0"],
        ["y", "0"],
        ["width", writeNumber(width)],
        ["height", writeNumber(height)],
        ["preserveAspectRatio", "xMidYMid slice"],
        ["href", href],
        ["inkscape:label", "photo"],
      ]),
    ];
    for (const overlay of photo.overlays ?? []) {
      const [x, y] = [overlay.x ?? 0, overlay.y ?? 0];
      const [w, h] = [overlay.width ?? width - x, overlay.height ?? height - y];
      const paint: [string, string][] = [["fill", `{${overlay.palette} ${[x, y, w, h].map(writeNumber).join(" ")}}`]];
      if (overlay.opacity !== undefined && overlay.opacity !== 1) {
        paint.push(["fill-opacity", writeNumber(overlay.opacity)]);
      }
      children.push(
        box(x, y, w, h, [
          ["style", writeStyle(paint)],
          ["inkscape:label", "overlay"],
        ]),
      );
    }
    const attributes: [string, string][] = [];
    if (canvasRadius !== undefined) {
      const id = `corner-${canvas}`;
      children.unshift(element("clipPath", [["id", id]], [box(0, 0, width, height)]));
      attributes.push(["clip-path", `url(#${id})`]);
    }
    attributes.push(["inkscape:label", "photo"]);
    index.push(element("g", attributes, children));
  }
  return {
    namedView: input.namedView,
    width,
    height,
    inset: [0, 0],
    indexStyle: input.indexStyle,
    index,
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
        const layers = placeBackground(design, input, canvas, corner, assetWidth, assetHeight, style);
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
