import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/**
 * An XML element. Attributes keep the order they are given in.
 *
 * @example
 * element("rect", [["x", "0"], ["y", "0"]]);
 */
export function element(
  name: string,
  attributes: [string, string][] = [],
  children: XmlNode[] = [],
  text?: string,
): XmlNode {
  return text === undefined ? { name, attributes, children } : { name, attributes, children, text };
}

/**
 * An attribute's value, if the element has it.
 *
 * @example
 * attributeOf(element("rect", [["x", "4"]]), "x"); // "4"
 */
export function attributeOf(node: XmlNode, key: string): string | undefined {
  return node.attributes.find(([name]) => name === key)?.[1];
}

/**
 * Changes an attribute's value in place; the attribute must exist.
 *
 * @example
 * attributeSet(node, "rx", "1");
 */
export function attributeSet(node: XmlNode, key: string, value: string): void {
  const attribute = node.attributes.find(([name]) => name === key);
  if (!attribute) throw new Error(`no attribute ${key}`);
  attribute[1] = value;
}

/**
 * A copy of a tree with `change` applied to every attribute value.
 *
 * @example
 * valuesMap(tree, (value) => value.replaceAll("{brand}", "#ffffff"));
 */
export function valuesMap(node: XmlNode, change: (value: string) => string): XmlNode {
  const copy: XmlNode = {
    ...node,
    attributes: node.attributes.map(([key, value]) => [key, change(value)]),
    children: node.children.map((child) => valuesMap(child, change)),
  };
  return copy;
}
