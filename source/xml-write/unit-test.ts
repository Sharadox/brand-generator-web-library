import { expect, test } from "vitest";
import { element } from "@sharadox/brand-generator-web-library/xml-node";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";

test("writes tabs, open/close groups, self-closing shapes and escaped values", () => {
  const tree = element(
    "svg",
    [["viewBox", "0 0 1 1"]],
    [
      element("g", [["a", `<&">`]]),
      element("path", [["d", "M 0 0"]]),
      element("text", [], [], "S"),
      element("g", [], [element("rect")]),
    ],
  );
  expect(writeXml(tree)).toBe(
    '<svg viewBox="0 0 1 1">\n\t<g a="&lt;&amp;&quot;&gt;"></g>\n\t<path d="M 0 0" />\n\t<text>S</text>\n\t<g>\n\t\t<rect />\n\t</g>\n</svg>\n',
  );
  expect(writeXml(element("svg"))).toBe("<svg></svg>\n");
});

test("escapes the characters XML reserves in text (an ampersand, a less-than sign), and reads back the same", () => {
  expect(writeXml(element("text", [], [], "A & <B>"))).toBe("<text>A &amp; &lt;B></text>\n");
  expect(readXml(writeXml(element("text", [], [], "A & <B>"))).text).toBe("A & <B>");
});
