import type { GradientSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** A palette token, optionally with the box it paints (`{palette x y width height}`, in the element's own space). */
const PAINT = /\{([a-z0-9-]+)((?: [^\s{}]+){4})?\}/g;

/**
 * A gradient's line across a box (x, y, width, height): by its CSS angle, centered, long enough that the end stops
 * reach the farthest corners; or its fractions of the box.
 *
 * @example
 * gradientLine({ angle: 90, stops }, [0, 0, 100, 50]); // [0, 25, 100, 25]
 */
export function gradientLine(
  gradient: GradientSettings,
  [x, y, width, height]: [number, number, number, number],
): [number, number, number, number] {
  if (gradient.angle === undefined) {
    return [x + gradient.x1! * width, y + gradient.y1! * height, x + gradient.x2! * width, y + gradient.y2! * height];
  }
  const radians = (gradient.angle * Math.PI) / 180;
  const [dx, dy] = [Math.sin(radians), -Math.cos(radians)];
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const [cx, cy] = [x + width / 2, y + height / 2];
  return [cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half];
}

/**
 * Paints every gradient palette of a tree in a color style: each palette token (`{brand}`, or `{brand x y w h}` with
 * the box it paints) whose palette has a gradient in that style becomes `url(#<palette>-<style>[-<box>])`, and the
 * gradients go in a `<defs>` (after the editor settings), their stop colors as stop tokens (`{brand#0}`), so a
 * light/dark style's colors follow the system like any other. Box tokens of flat palettes become plain tokens. A tree
 * without gradient palettes is returned as it is.
 *
 * @example
 * const painted = addPaintServers(design, document.tree, "black");
 */
export function addPaintServers(design: BrandDesign, tree: XmlNode, style: string): XmlNode {
  const gradients = new Map<string, XmlNode>();
  const { palettes } = design.configuration;
  const paint = (value: string) =>
    value.replace(PAINT, (token, palette: string, box: string | undefined) => {
      if (!palettes.includes(palette)) return token;
      const gradient = design.gradient(style, palette);
      if (!gradient) return `{${palette}}`;
      const numbers = box?.trim().split(" ").map(Number) as [number, number, number, number] | undefined;
      const id = [palette, style, ...(numbers ?? []).map(writeNumber)].join("-");
      if (!gradients.has(id)) gradients.set(id, linearGradient(design, palette, gradient, id, numbers));
      return `url(#${id})`;
    });
  const visit = (node: XmlNode): XmlNode => ({
    ...node,
    attributes: node.attributes.map(([key, value]) => [key, paint(value)]),
    children: node.children.map(visit),
  });
  const painted = visit(tree);
  if (!gradients.size) return painted;
  const at = painted.children.findIndex(({ name }) => name === "sodipodi:namedview") + 1;
  painted.children.splice(at, 0, element("defs", [], [...gradients.values()]));
  return painted;
}

function linearGradient(
  design: BrandDesign,
  palette: string,
  gradient: GradientSettings,
  id: string,
  box: [number, number, number, number] | undefined,
): XmlNode {
  const attributes: [string, string][] = [["id", id]];
  let line: number[];
  if (box) {
    attributes.push(["gradientUnits", "userSpaceOnUse"]);
    line = gradientLine(gradient, box);
  } else {
    if (gradient.angle !== undefined) {
      throw new Error(`the gradient of \`${palette}\` is by angle: it needs the painted box`);
    }
    line = [gradient.x1!, gradient.y1!, gradient.x2!, gradient.y2!];
  }
  ["x1", "y1", "x2", "y2"].forEach((key, index) => attributes.push([key, writeNumber(line[index]!)]));
  return element(
    "linearGradient",
    attributes,
    gradient.stops.map(({ offset, opacity }, index) => {
      const stop: [string, string][] = [
        ["offset", writeNumber(offset)],
        ["stop-color", design.stopToken(palette, index)],
      ];
      if (opacity !== undefined && opacity !== 1) stop.push(["stop-opacity", writeNumber(opacity)]);
      return element("stop", stop);
    }),
  );
}
