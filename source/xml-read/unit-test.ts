import { expect, test } from "vitest";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";

const NAMESPACES =
  'xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:other="urn:other"';

test("reads elements with their Inkscape and Sodipodi prefixes, dropping namespace declarations", () => {
  const tree = readXml(
    `<?xml version="1.0"?>\n<!-- drawn -->\n<svg ${NAMESPACES} viewBox="0 0 32 32">\n\t<sodipodi:namedview inkscape:deskcolor="#000000"><inkscape:grid color='#ffffff'/></sodipodi:namedview>\n\t<g inkscape:label="index" other:thing="x"><path d="M 0 0"/></g>\n</svg>`,
  );
  expect(tree).toEqual({
    name: "svg",
    attributes: [["viewBox", "0 0 32 32"]],
    children: [
      {
        name: "sodipodi:namedview",
        attributes: [["inkscape:deskcolor", "#000000"]],
        children: [{ name: "inkscape:grid", attributes: [["color", "#ffffff"]], children: [] }],
      },
      {
        name: "g",
        attributes: [
          ["inkscape:label", "index"],
          ["thing", "x"],
        ],
        children: [{ name: "path", attributes: [["d", "M 0 0"]], children: [] }],
      },
    ],
  });
});

test("decodes entities, normalizes whitespace in values and trims a leaf's text", () => {
  const tree = readXml(
    `<svg ${NAMESPACES}><text x="1&#10;2&#x9;" title="a&amp;b &lt;&gt;&quot;&apos;	c"> S&amp;x </text><g> <!-- c --> </g><style><![CDATA[a>b]]></style><desc>  </desc></svg>`,
  );
  expect(tree.children[0]).toEqual({
    name: "text",
    attributes: [
      ["x", "1\n2\t"],
      ["title", "a&b <>\"' c"],
    ],
    children: [],
    text: "S&x",
  });
  expect(tree.children[1]).toEqual({ name: "g", attributes: [], children: [] });
  expect(tree.children[2]!.text).toBe("a>b");
  expect(tree.children[3]).toEqual({ name: "desc", attributes: [], children: [] });
});

test("refuses what it cannot read", () => {
  expect(() => readXml("<svg><g></svg>")).toThrow("expected </g>");
  expect(() => readXml("<svg a=1/>")).toThrow("bad attribute");
  expect(() => readXml("text")).toThrow("no root element");
  expect(() => readXml("<svg>&nope;</svg>")).toThrow("unknown entity &nope;");
  expect(() => readXml("<p:svg/>")).toThrow("unknown namespace prefix p");
});

test("keeps only a leaf's first text: a CDATA section after a comment is no text", () => {
  expect(readXml("<style><!-- c --><![CDATA[a>b]]></style>")).toEqual({ name: "style", attributes: [], children: [] });
});
