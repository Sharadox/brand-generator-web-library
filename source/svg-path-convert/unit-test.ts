import { expect, test } from "vitest";
import { convertSvgPath } from "@sharadox/brand-generator-web-library/svg-path-convert";

test("converts absolute and relative lines, with implicit line commands", () => {
  expect(convertSvgPath("M 1 1 2 1 L 3 3 l 1 0 H 5 h 1 V 6 v -1 m 1 1 1 1 z")).toEqual({
    verbs: ["move", "line", "line", "line", "line", "line", "line", "line", "move", "line", "close"],
    points: [1, 1, 2, 1, 3, 3, 4, 3, 5, 3, 6, 3, 6, 6, 6, 5, 7, 6, 8, 7],
  });
});

test("converts curves, reflecting the control points of smooth ones", () => {
  expect(convertSvgPath("M0,0 C 1 1 2 1 3 0 S 5 -1 6 0 s 2 1 3 0 c 1 1 2 1 3 0")).toEqual({
    verbs: ["move", "cubic", "cubic", "cubic", "cubic"],
    points: [0, 0, 1, 1, 2, 1, 3, 0, 4, -1, 5, -1, 6, 0, 7, 1, 8, 1, 9, 0, 10, 1, 11, 1, 12, 0],
  });
  expect(convertSvgPath("M 0 0 L 1 0 S 2 1 3 0")).toEqual({
    verbs: ["move", "line", "cubic"],
    points: [0, 0, 1, 0, 1, 0, 2, 1, 3, 0],
  });
  expect(convertSvgPath("M 0 0 Q 1 1 2 0 T 4 0 t 2 0 q 1 1 2 0 L 9 0 T 10 0")).toEqual({
    verbs: ["move", "quadratic", "quadratic", "quadratic", "quadratic", "line", "quadratic"],
    points: [0, 0, 1, 1, 2, 0, 3, -1, 4, 0, 5, 1, 6, 0, 7, 1, 8, 0, 9, 0, 9, 0, 10, 0],
  });
});

test("converts arcs into kurbo's curves, and straight ones into lines", () => {
  // kurbo's quarter circle from (1, 0) to (0, 1), rounded to f32; the relative arc of no radius is a line.
  expect(convertSvgPath("M 1 0 A 1 1 0 0 1 0 1 a 0 0 0 1,0 1 1")).toEqual({
    verbs: ["move", "cubic", "line"],
    points: [
      1,
      0,
      1,
      Math.fround(0.5522847498307933),
      Math.fround(0.5522847498307935),
      1,
      Math.fround(6.123233995736766e-17),
      1,
      Math.fround(1 + 6.123233995736766e-17),
      2,
    ],
  });
});

test("starts again from the last move after a close", () => {
  expect(convertSvgPath("M 1 1 L 2 1 Z Z L 3 3 z m 1 1 l 1 0")).toEqual({
    verbs: ["move", "line", "close", "move", "line", "close", "move", "line"],
    points: [1, 1, 2, 1, 1, 1, 3, 3, 2, 2, 3, 2],
  });
});

test("keeps what comes before an error", () => {
  expect(convertSvgPath("L 1 1")).toBeUndefined();
  expect(convertSvgPath("x")).toBeUndefined();
  expect(convertSvgPath("M 0 0 L 1 1 Z 2 2")).toEqual({ verbs: ["move", "line", "close"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 L 2 #")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 L 2 1e")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 L 2 .")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 A 1 1 0 2 0 3 3")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 A 1 1 0 0")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1 1 # 2 2")).toEqual({ verbs: ["move", "line"], points: [0, 0, 1, 1] });
  expect(convertSvgPath("M 0 0 L 1e1 2.5E-1")).toEqual({ verbs: ["move", "line"], points: [0, 0, 10, 0.25] });
  expect(convertSvgPath("M 0 0")).toBeUndefined();
});
