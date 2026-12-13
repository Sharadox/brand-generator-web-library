import { expect, test } from "vitest";
import { readSvg } from "@sharadox/brand-generator-web-library/svg-read";

const NAMESPACE = 'xmlns="http://www.w3.org/2000/svg"';

test("reads elements and their unprefixed attributes, decoded", () => {
  const root = readSvg(
    `<?xml version="1.0"?>\n<!-- a comment --><svg ${NAMESPACE} xmlns:xlink="http://www.w3.org/1999/xlink" viewBox='0 0 1 1'>` +
      `<g id="a&amp;b&#x41;&#66;&lt;&gt;&quot;&apos;" data-value="1\n2\t3"><![CDATA[<text>]]>text<svg:rect /></g >` +
      `<path xlink:href="#a" d="M 0 0" /></svg>`,
  );
  expect(root.name).toBe("svg");
  expect(root.parent).toBeUndefined();
  expect([...root.attributes]).toEqual([
    ["xmlns", "http://www.w3.org/2000/svg"],
    ["viewBox", "0 0 1 1"],
  ]);
  const [group, path] = root.children;
  expect(group!.parent).toBe(root);
  expect([...group!.attributes]).toEqual([
    ["id", "a&bAB<>\"'"],
    ["data-value", "1 2 3"],
  ]);
  expect(group!.children.map((child) => child.name)).toEqual(["svg:rect"]);
  expect([...path!.attributes]).toEqual([["d", "M 0 0"]]);
});

test("refuses what is not a well-formed SVG document", () => {
  expect(() => readSvg(`<!DOCTYPE svg><svg ${NAMESPACE} />`)).toThrow("document type declaration");
  expect(() => readSvg(`<svg ${NAMESPACE}><g></svg>`)).toThrow("closes <svg> where it should close <g>");
  expect(() => readSvg(`<svg ${NAMESPACE}></svg></g>`)).toThrow("closes <g> where it should close <>");
  expect(() => readSvg(`<svg ${NAMESPACE}><g a=1 /></svg>`)).toThrow("not well-formed");
  expect(() => readSvg(`<svg ${NAMESPACE}><g>`)).toThrow("exactly one root element");
  expect(() => readSvg(`<svg ${NAMESPACE} /><svg ${NAMESPACE} />`)).toThrow("exactly one root element");
  expect(() => readSvg("")).toThrow("exactly one root element");
  expect(() => readSvg('<svg xmlns="http://example.com" />')).toThrow("an SVG `svg` element");
  expect(() => readSvg(`<g ${NAMESPACE} />`)).toThrow("an SVG `svg` element");
  expect(() => readSvg(`<svg ${NAMESPACE} a="1" a="2" />`)).toThrow("repeats the attribute `a`");
  expect(() => readSvg(`<svg ${NAMESPACE} a="&nbsp;" />`)).toThrow("unknown entity &nbsp;");
});
