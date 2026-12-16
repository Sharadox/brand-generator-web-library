import { expect, test } from "vitest";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";

test("merges a JSON Merge Patch: objects key by key, null removes, the rest replaces", () => {
  expect(
    mergeConfiguration({ a: { b: 1, c: 2 }, d: [1], e: 1 }, { a: { b: 3, c: null, f: 4 }, d: [2], e: { x: 1 } }),
  ).toEqual({
    a: { b: 3, f: 4 },
    d: [2],
    e: { x: 1 },
  });
  expect(mergeConfiguration([1], { a: 1 })).toEqual({ a: 1 });
});

test("leaves the nulls of an added object out, as merging over nothing does", () => {
  expect(mergeConfiguration({}, { add: { backgrounds: null, gap: 8 } })).toEqual({ add: { gap: 8 } });
});
