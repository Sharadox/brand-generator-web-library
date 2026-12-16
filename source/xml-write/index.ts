import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

const escape = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * Writes a tree as XML, one element per line indented with tabs (Prettier formats it afterwards): groups and the
 * root stay open/close pairs (`></g>`), other empty elements close themselves, leaf text is written with `&` and `<`
 * escaped.
 *
 * @example
 * writeXml(element("svg", [["viewBox", "0 0 32 32"]])); // '<svg viewBox="0 0 32 32"></svg>\n'
 */
export function writeXml(node: XmlNode): string {
  const output: string[] = [];
  write(node, 0, output);
  return output.join("");
}

function write(node: XmlNode, depth: number, output: string[]): void {
  const indent = "\t".repeat(depth);
  output.push(indent, "<", node.name);
  for (const [key, value] of node.attributes) output.push(` ${key}="${escape(value)}"`);
  if (node.text !== undefined) {
    output.push(`>${node.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</${node.name}>\n`);
  } else if (node.children.length === 0) {
    output.push(node.name === "g" || node.name === "svg" ? `></${node.name}>\n` : " />\n");
  } else {
    output.push(">\n");
    for (const child of node.children) write(child, depth + 1, output);
    output.push(indent, `</${node.name}>\n`);
  }
}
