import { expect, test } from "vitest";
import { PathBuilder } from "@sharadox/brand-generator-web-library/path-builder";

test("builds a rectangle's path directly", () => {
  expect(PathBuilder.fromRectangle(1, 2, 3, 4)).toEqual({
    verbs: ["move", "line", "line", "line", "close"],
    points: [1, 2, 3, 2, 3, 4, 1, 4],
  });
});

test("rounds points to f32, replaces a lone move, and closes once", () => {
  const builder = new PathBuilder();
  builder.close();
  builder.moveTo(5, 5);
  builder.moveTo(0.1, 0);
  builder.lineTo(1, 0);
  builder.quadraticTo(2, 1, 3, 0);
  builder.cubicTo(4, 1, 5, 1, 6, 0);
  builder.close();
  builder.close();
  expect(builder.finish()).toEqual({
    verbs: ["move", "line", "quadratic", "cubic", "close"],
    points: [Math.fround(0.1), 0, 1, 0, 2, 1, 3, 0, 4, 1, 5, 1, 6, 0],
  });
});

test("starts a contour at the last move after a close, and at the origin at first", () => {
  const builder = new PathBuilder();
  builder.lineTo(1, 1);
  builder.lineTo(2, 0);
  builder.close();
  builder.lineTo(3, 3);
  expect(builder.finish()).toEqual({
    verbs: ["move", "line", "line", "close", "move", "line"],
    points: [0, 0, 1, 1, 2, 0, 0, 0, 3, 3],
  });
});

test("draws arcs as kurbo's curves from the f32 last point, straight ones as lines", () => {
  const builder = new PathBuilder();
  builder.arcTo(1, 1, 0, false, true, 0, 1);
  builder.moveTo(1, 0);
  builder.arcTo(1, 1, 0, false, true, 0, 1);
  builder.arcTo(0, 1, 0, false, true, 0, 2);
  // kurbo's quarter circle from (1, 0) to (0, 1), rounded to f32.
  expect(builder.finish()).toEqual({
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
      0,
      2,
    ],
  });
});

test("finishes nothing without a segment or with points out of range", () => {
  expect(new PathBuilder().finish()).toBeUndefined();
  const move = new PathBuilder();
  move.moveTo(1, 1);
  expect(move.finish()).toBeUndefined();
  const infinite = new PathBuilder();
  infinite.moveTo(0, 0);
  infinite.lineTo(1e39, 0);
  expect(infinite.finish()).toBeUndefined();
  const wide = new PathBuilder();
  wide.moveTo(-3e38, 0);
  wide.lineTo(3e38, 0);
  expect(wide.finish()).toBeUndefined();
  const tall = new PathBuilder();
  tall.moveTo(0, -3e38);
  tall.lineTo(0, 3e38);
  expect(tall.finish()).toBeUndefined();
});
