import type { SvgElement } from "@sharadox/brand-generator-web-library/svg-read/type";

/** The SVG namespace. */
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** The predefined XML entities. */
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/**
 * Reads an SVG document into its element tree, the way usvg 0.51 (through roxmltree) sees it: elements and their
 * unprefixed attributes (entities decoded, white space characters in values turned into spaces); text, comments and
 * processing instructions are dropped. Prefixed elements keep their prefix in their name, so usvg's converters ignore
 * them; prefixed attributes (`xmlns:…`, `xlink:…`) are dropped.
 *
 * @param text - The SVG document.
 * @returns The root `svg` element.
 * @throws When the document is not well-formed XML, has a document type declaration, or its root is not an SVG
 * `svg` element.
 * @example
 * readSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" /></svg>').children[0]?.name; // "rect"
 */
export function readSvg(text: string): SvgElement {
  const document: SvgElement = { name: "", attributes: new Map(), children: [] };
  let parent = document;
  const pattern =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<|[^<]+/g;
  for (const match of text.matchAll(pattern)) {
    const [whole, closingName, openingName, attributeText, selfClosing] = match;
    if (whole.startsWith("<!DOCTYPE")) {
      throw new Error("SVG documents with a document type declaration are not supported");
    }
    if (closingName !== undefined) {
      if (closingName !== parent.name || parent.parent === undefined) {
        throw new Error(`the SVG closes <${closingName}> where it should close <${parent.name}>`);
      }
      parent = parent.parent;
    } else if (openingName !== undefined) {
      const element: SvgElement = {
        name: openingName,
        attributes: readAttributes(attributeText!),
        children: [],
        parent,
      };
      parent.children.push(element);
      if (selfClosing !== "/") {
        parent = element;
      }
    } else if (whole === "<") {
      throw new Error("the SVG is not well-formed XML");
    }
  }
  const root = document.children[0];
  if (parent !== document || document.children.length !== 1 || root === undefined) {
    throw new Error("the SVG must have exactly one root element, closed");
  }
  if (root.name !== "svg" || root.attributes.get("xmlns") !== SVG_NAMESPACE) {
    throw new Error("the root element must be an SVG `svg` element");
  }
  delete root.parent;
  return root;
}

/** The attributes of an element's start tag, without the prefixed ones. */
function readAttributes(text: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const [, name, doubleQuoted, singleQuoted] of text.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (attributes.has(name!)) {
      throw new Error(`the SVG repeats the attribute \`${name}\``);
    }
    if (!name!.includes(":")) {
      attributes.set(name!, decode(doubleQuoted ?? singleQuoted!));
    }
  }
  return attributes;
}

/** An attribute value as XML reads it: entities and character references decoded, white space as spaces. */
function decode(value: string): string {
  return value.replace(/[\t\n\r]/g, " ").replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (whole, entity: string) => {
    if (entity.startsWith("#x")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith("#")) {
      return String.fromCodePoint(Number(entity.slice(1)));
    }
    const decoded = ENTITIES[entity];
    if (decoded === undefined) {
      throw new Error(`the SVG uses the unknown entity ${whole}`);
    }
    return decoded;
  });
}
