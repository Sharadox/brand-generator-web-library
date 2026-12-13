import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { roundPath } from "@sharadox/brand-generator-web-library/path-round";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/**
 * The artwork (an `index` layer's children) in a corner style of radius `radius`: every path's external corners
 * rounded (see `roundPath`); radius 0 leaves it as drawn.
 *
 * @example
 * applyCornerToArtwork(icon.index, 1);
 */
export function applyCornerToArtwork(nodes: XmlNode[], radius: number): XmlNode[] {
  if (radius === 0) return nodes;
  return nodes.map((node) => ({
    ...node,
    attributes: node.attributes.map(([key, value]) => [key, key === "d" ? roundPath(value, radius) : value]),
    children: applyCornerToArtwork(node.children, radius),
  }));
}

/**
 * Guides or shapes in a corner style: every `rect` but `border` (which delimits the canvas, not a shape) gets
 * `rx`/`ry` = `radius`, when the corner style (`cornerRadius`) is not sharp.
 *
 * @example
 * applyCornerToShapes(icon.template, 1, 1);
 */
export function applyCornerToShapes(nodes: XmlNode[], cornerRadius: number, radius: number): XmlNode[] {
  if (cornerRadius === 0) return nodes;
  return nodes.map((node) => {
    const border = node.attributes.some(([key, value]) => key === "inkscape:label" && value === "border");
    return {
      ...node,
      attributes: node.attributes.map(([key, value]) => [
        key,
        node.name === "rect" && !border && (key === "rx" || key === "ry") ? writeNumber(radius) : value,
      ]),
      children: applyCornerToShapes(node.children, cornerRadius, radius),
    };
  });
}
