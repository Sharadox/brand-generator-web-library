import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { attributeOf, element } from "@sharadox/brand-generator-web-library/xml-node";
import { parseStyle, writeStyle } from "@sharadox/brand-generator-web-library/style-property";
import { writeRgb } from "@sharadox/brand-generator-web-library/color-rgb";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** Presentation attributes in the canonical style order. */
const PRESENTATION = [
  "display",
  "font-family",
  "font-weight",
  "font-size",
  "fill",
  "fill-rule",
  "stroke",
  "stroke-width",
];

/**
 * Turns an `inkscape.svg` tree (with palette tokens) into the production `index.svg` tree: no editor settings or
 * Inkscape attributes; guides as lines; text as its outlines; hidden elements dropped; styles as presentation
 * attributes with `rgb()` colors and `calc()` evaluated; a group kept only when it selects a part of the asset. A
 * light/dark color style puts its colors in a `<style>` (light by default, dark under `prefers-color-scheme`).
 *
 * @example
 * writeXml(convertProduction(design, document.tree, "black"));
 */
export function convertProduction(design: BrandDesign, tree: XmlNode, style: string): XmlNode {
  const root = convert(tree, 0)[0]!;
  liftSingleGroup(root);
  root.children = root.children.map(unwrapSingle);
  const rules: [string, string, string][] = [];
  colors(design, root, ":root", style, rules);
  if (rules.length) root.children.unshift(element("style", [], [], css(design, rules, style)));
  return root;
}

/** A lone `index` or `template` group is not needed: its attributes move up to `<svg>` (after any `<defs>`). */
function liftSingleGroup(root: XmlNode): void {
  const definitions = root.children.filter(({ name }) => name === "defs");
  const groups = root.children.filter(({ name }) => name !== "defs");
  const [group] = groups;
  if (groups.length === 1 && group!.name === "g") {
    root.attributes.push(...group!.attributes);
    root.children = [...definitions, ...group!.children];
  }
}

/** A `<g>` with one child is removed; its attributes move down to the child. Bottom-up. */
function unwrapSingle(node: XmlNode): XmlNode {
  const children = node.children.map(unwrapSingle);
  if (node.name === "g" && children.length === 1) return merge(node.attributes, children[0]!);
  return { ...node, children };
}

/** The child keeps its geometry, then the transforms (the group's first), then the presentation attributes. */
function merge(group: [string, string][], child: XmlNode): XmlNode {
  const find = (list: [string, string][], key: string) => list.find(([name]) => name === key)?.[1];
  const attributes: [string, string][] = child.attributes.filter(
    ([key]) => key !== "transform" && !PRESENTATION.includes(key),
  );
  const transform = [find(group, "transform"), find(child.attributes, "transform")].filter(
    (value) => value !== undefined,
  );
  if (transform.length) attributes.push(["transform", transform.join(" ")]);
  for (const key of PRESENTATION) {
    const value = find(child.attributes, key) ?? find(group, key);
    if (value !== undefined) attributes.push([key, value]);
  }
  for (const [key, value] of [...group, ...child.attributes]) {
    if (!attributes.some(([name]) => name === key)) attributes.push([key, value]);
  }
  return { ...child, attributes };
}

function colors(
  design: BrandDesign,
  node: XmlNode,
  selector: string,
  style: string,
  rules: [string, string, string][],
) {
  const kept: [string, string][] = [];
  for (const [key, value] of node.attributes) {
    const palette = design.paletteOfToken(value);
    if (palette === undefined) kept.push([key, value]);
    else if (design.followsSystem(style)) rules.push([selector, key, palette]);
    else kept.push([key, writeRgb(design.hex(style, palette))!]);
  }
  node.attributes = kept;
  const names = node.children.map(({ name }) => name);
  node.children.forEach((child, position) => {
    const same = names.flatMap((name, index) => (name === child.name ? [index] : []));
    let part = child.name;
    if (same.length > 1) {
      const order = same.indexOf(position);
      part += order === 0 ? ":first-of-type" : `:nth-of-type(${order + 1})`;
    }
    colors(design, child, `${selector} > ${part}`, style, rules);
  });
}

function css(design: BrandDesign, rules: [string, string, string][], style: string): string {
  const block = (colorStyle: string, indent: string) => {
    const selectors = [...new Set(rules.map(([selector]) => selector))];
    return selectors
      .map((selector) => {
        const declarations = rules
          .filter(([other]) => other === selector)
          .map(([, property, palette]) => `${property}: ${writeRgb(design.hex(colorStyle, palette))!};`);
        return `${indent}${selector} { ${declarations.join(" ")} }`;
      })
      .join("\n\n");
  };
  return `\n${block(design.light(style), "")}\n\n@media (prefers-color-scheme: dark) {\n${block(design.dark(style), "\t")}\n}\n`;
}

/** Depth 0 is `<svg>`; depth 1 holds the `index` and `template` groups, the only groups that may be dropped. */
function convert(node: XmlNode, depth: number): XmlNode[] {
  if (node.name.includes(":")) return [];
  const attributes: [string, string][] = [];
  for (const [key, value] of node.attributes) {
    if (key.startsWith("inkscape:") || key.startsWith("sodipodi:") || key.startsWith("xmlns:")) continue;
    if (key !== "style") {
      attributes.push([key, value]);
      continue;
    }
    for (const [property, propertyValue] of parseStyle(value)) {
      if (property === "display" && propertyValue === "none") return [];
      if (property.startsWith("font-")) continue;
      attributes.push([property, attributeValue(propertyValue)]);
    }
  }
  const children = guideLines(outlines(node.children)).flatMap((child) => convert(child, depth + 1));
  if (node.name === "g" && depth === 1) {
    if (!children.length) return [];
    if (!attributes.length) return children;
  }
  const result: XmlNode = { name: node.name, attributes, children };
  if (node.text !== undefined) result.text = node.text;
  return [result];
}

/** Among siblings with a `<text>`, the texts go and the hidden elements (the outlines) are shown. */
function outlines(children: XmlNode[]): XmlNode[] {
  if (!children.some(({ name }) => name === "text")) return children;
  return children.filter(({ name }) => name !== "text").map(visible);
}

/** A hidden `<line>` and a `<path d="M x1 y1 L x2 y2">` with the same points are one guide: the line stays. */
function guideLines(children: XmlNode[]): XmlNode[] {
  const points = (line: XmlNode) => {
    const values = ["x1", "y1", "x2", "y2"].map((key) => attributeOf(line, key));
    if (values.includes(undefined)) return undefined;
    return `M ${values[0]} ${values[1]} L ${values[2]} ${values[3]}`;
  };
  const lines = children.filter(({ name }) => name === "line").flatMap((line) => points(line) ?? []);
  const paths = children.filter(({ name }) => name === "path").flatMap((path) => attributeOf(path, "d") ?? []);
  return children
    .filter((child) => {
      const d = child.name === "path" ? attributeOf(child, "d") : undefined;
      return !(d !== undefined && lines.includes(d));
    })
    .map((child) => {
      const d = child.name === "line" ? points(child) : undefined;
      return d !== undefined && paths.includes(d) ? visible(child) : child;
    });
}

/** Removes `display: none` from an element's style. */
function visible(node: XmlNode): XmlNode {
  const attributes: [string, string][] = [];
  for (const [key, value] of node.attributes) {
    if (key !== "style") {
      attributes.push([key, value]);
      continue;
    }
    const properties = parseStyle(value).filter(
      ([property, propertyValue]) => !(property === "display" && propertyValue === "none"),
    );
    if (properties.length) attributes.push([key, writeStyle(properties)]);
  }
  return { ...node, attributes };
}

function attributeValue(value: string): string {
  const color = writeRgb(value);
  if (color !== undefined) return color;
  if (value.startsWith("calc(") && value.endsWith(")")) {
    const factors = value
      .slice(5, -1)
      .split("*")
      .map((factor) => readNumber(factor.trim()));
    if (!factors.includes(undefined))
      return writeNumber(factors.reduce<number>((product, factor) => product * factor!, 1));
  }
  return value;
}
