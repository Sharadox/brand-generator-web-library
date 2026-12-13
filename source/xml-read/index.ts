import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

const PREFIXES: Record<string, string> = {
  "http://www.inkscape.org/namespaces/inkscape": "inkscape",
  "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd": "sodipodi",
};
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Decodes the entities and character references of a text or attribute value. */
function decode(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|\w+);/g, (match, name: string) => {
    if (name.startsWith("#x")) return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    if (name.startsWith("#")) return String.fromCodePoint(Number.parseInt(name.slice(1), 10));
    const value = ENTITIES[name];
    if (value === undefined) throw new Error(`unknown entity ${match}`);
    return value;
  });
}

interface RawElement {
  name: string;
  attributes: [string, string][];
  children: RawElement[];
  /** The element's first child when it is text (its content, decoded). */
  firstText?: string;
}

/**
 * Reads an XML document (an Inkscape SVG) into a tree, as the generator needs it: elements and attributes in the
 * Inkscape or Sodipodi namespace get those prefixes, others their local name; namespace declarations, comments and
 * processing instructions are left out; attribute values are decoded and their tabs and line breaks become spaces
 * (XML attribute-value normalization); a leaf element keeps its text, trimmed, when there is any.
 *
 * @example
 * readXml('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"/>'); // { name: "svg", attributes: [["viewBox", "0 0 32 32"]], children: [] }
 */
export function readXml(text: string): XmlNode {
  let at = 0;
  const skipMisc = () => {
    for (;;) {
      const rest = text.slice(at);
      const space = /^\s+/.exec(rest);
      if (space) at += space[0].length;
      else if (rest.startsWith("<?")) at = text.indexOf("?>", at) + 2;
      else if (rest.startsWith("<!--")) at = text.indexOf("-->", at) + 3;
      else return;
    }
  };
  const parseElement = (namespaces: Map<string, string>): [RawElement, Map<string, string>] => {
    const open = /^<([\w:.-]+)/.exec(text.slice(at))!;
    at += open[0].length;
    const raw: [string, string][] = [];
    for (;;) {
      const rest = text.slice(at);
      const space = /^\s*/.exec(rest)![0];
      at += space.length;
      if (text.startsWith("/>", at) || text.startsWith(">", at)) break;
      const attribute = /^([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(text.slice(at));
      if (!attribute) throw new Error(`bad attribute at ${at}`);
      at += attribute[0].length;
      raw.push([attribute[1]!, decode((attribute[2] ?? attribute[3]!).replace(/[\t\n\r]/g, " "))]);
    }
    const scope = new Map(namespaces);
    for (const [key, value] of raw) {
      if (key === "xmlns") scope.set("", value);
      else if (key.startsWith("xmlns:")) scope.set(key.slice(6), value);
    }
    const qualified = (name: string, element: boolean) => {
      const colon = name.indexOf(":");
      if (colon < 0) return element ? name : name;
      const prefix = name.slice(0, colon);
      const uri = scope.get(prefix);
      if (uri === undefined) throw new Error(`unknown namespace prefix ${prefix}`);
      const known = PREFIXES[uri];
      return known ? `${known}:${name.slice(colon + 1)}` : name.slice(colon + 1);
    };
    const node: RawElement = {
      name: qualified(open[1]!, true),
      attributes: raw
        .filter(([key]) => key !== "xmlns" && !key.startsWith("xmlns:"))
        .map(([key, value]) => [qualified(key, false), value]),
      children: [],
    };
    if (text.startsWith("/>", at)) {
      at += 2;
      return [node, scope];
    }
    at += 1;
    let first = true;
    for (;;) {
      if (text.startsWith(`</`, at)) {
        const close = /^<\/([\w:.-]+)\s*>/.exec(text.slice(at));
        if (!close || close[1] !== open[1]) throw new Error(`expected </${open[1]}> at ${at}`);
        at += close[0].length;
        return [node, scope];
      }
      if (text.startsWith("<!--", at)) {
        at = text.indexOf("-->", at) + 3;
        first = false;
      } else if (text.startsWith("<![CDATA[", at)) {
        const end = text.indexOf("]]>", at);
        if (first) node.firstText = text.slice(at + 9, end);
        at = end + 3;
        first = false;
      } else if (text.startsWith("<", at)) {
        node.children.push(parseElement(scope)[0]);
        first = false;
      } else {
        const end = text.indexOf("<", at);
        if (first) node.firstText = decode(text.slice(at, end));
        at = end;
        first = false;
      }
    }
  };
  skipMisc();
  if (!text.startsWith("<", at)) throw new Error("no root element");
  const [root] = parseElement(new Map());
  return convert(root);
}

function convert(raw: RawElement): XmlNode {
  const node: XmlNode = { name: raw.name, attributes: raw.attributes, children: raw.children.map(convert) };
  const text = raw.firstText?.trim();
  if (node.children.length === 0 && text) node.text = text;
  return node;
}
