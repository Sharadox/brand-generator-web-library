import { expect, test } from "vitest";
import { element, attributeOf, attributeSet, valuesMap } from "@sharadox/brand-generator-web-library/xml-node";

test("builds an element with ordered attributes, children and text", () => {
  const node = element("g", [["inkscape:label", "index"]], [element("path", [["d", "M 0 0"]])]);
  expect(node).toEqual({
    name: "g",
    attributes: [["inkscape:label", "index"]],
    children: [{ name: "path", attributes: [["d", "M 0 0"]], children: [] }],
  });
  expect(element("text", [], [], "S").text).toBe("S");
});

test("reads and changes attributes", () => {
  const node = element("rect", [["x", "0"]]);
  expect(attributeOf(node, "x")).toBe("0");
  expect(attributeOf(node, "y")).toBeUndefined();
  attributeSet(node, "x", "4");
  expect(attributeOf(node, "x")).toBe("4");
  expect(() => attributeSet(node, "y", "1")).toThrow("no attribute y");
});

test("maps every attribute value in a tree, without changing the original", () => {
  const tree = element("g", [["fill", "{a}"]], [element("path", [["stroke", "{a}"]])]);
  const mapped = valuesMap(tree, (value) => value.replace("{a}", "#000000"));
  expect(mapped.attributes[0]).toEqual(["fill", "#000000"]);
  expect(mapped.children[0]!.attributes[0]).toEqual(["stroke", "#000000"]);
  expect(tree.attributes[0]).toEqual(["fill", "{a}"]);
});
