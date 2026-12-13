import { expect, test } from "vitest";
import {
  concatenateTransforms,
  IDENTITY,
  isIdentity,
  readSvgTransform,
} from "@sharadox/brand-generator-web-library/transform";

const f32 = Math.fround;

test("tells the identity, whatever the sign of its zeros", () => {
  expect(isIdentity({ sx: 1, ky: -0, kx: 0, sy: 1, tx: -0, ty: 0 })).toBe(true);
  expect(isIdentity({ ...IDENTITY, ty: 1 })).toBe(false);
});

test("concatenates transforms in f32, the inner one applied first", () => {
  const scale = { sx: 2, ky: 0, kx: 0, sy: 3, tx: 1, ty: 1 };
  const translate = { ...IDENTITY, tx: 5, ty: 7 };
  expect(concatenateTransforms(IDENTITY, translate)).toBe(translate);
  expect(concatenateTransforms(scale, IDENTITY)).toBe(scale);
  expect(concatenateTransforms(scale, translate)).toEqual({ sx: 2, ky: 0, kx: 0, sy: 3, tx: 11, ty: 22 });
  // 0.1 × 0.1 rounds to f32 once, then 0.1 × 3 + 0.1 twice.
  expect(
    concatenateTransforms({ ...IDENTITY, sx: f32(0.1), tx: f32(0.1) }, { ...IDENTITY, sx: f32(0.1), tx: 3 }),
  ).toEqual({ sx: f32(f32(0.1) * f32(0.1)), ky: 0, kx: 0, sy: 1, tx: f32(f32(f32(0.1) * 3) + f32(0.1)), ty: 0 });
  const skew = { sx: 1, ky: 0.5, kx: 0, sy: 1, tx: 0, ty: 1 };
  expect(concatenateTransforms(skew, { ...IDENTITY, tx: 2, ty: 4 })).toEqual({
    sx: 1,
    ky: 0.5,
    kx: 0,
    sy: 1,
    tx: 2,
    ty: 6,
  });
});

test("reads transform lists in f64, then rounds them to f32", () => {
  expect(readSvgTransform("translate(10 20) scale(2)")).toEqual({ sx: 2, ky: 0, kx: 0, sy: 2, tx: 10, ty: 20 });
  expect(readSvgTransform(" translate(5) , scale(2,3)")).toEqual({ sx: 2, ky: 0, kx: 0, sy: 3, tx: 5, ty: 0 });
  expect(readSvgTransform("matrix(1,2,3,4,5,6)")).toEqual({ sx: 1, ky: 2, kx: 3, sy: 4, tx: 5, ty: 6 });
  expect(readSvgTransform("translate(14.5 7.407218639484) scale(0.249635947576)")).toEqual({
    sx: f32(0.249635947576),
    ky: 0,
    kx: 0,
    sy: f32(0.249635947576),
    tx: 14.5,
    ty: f32(7.407218639484),
  });
  expect(readSvgTransform("")).toEqual(IDENTITY);
});

test("reads rotations and skews with correctly rounded sines and tangents", () => {
  const cosine = f32(6.123233995736766e-17);
  expect(readSvgTransform("rotate(90)")).toEqual({ sx: cosine, ky: 1, kx: -1, sy: cosine, tx: 0, ty: 0 });
  // translate(1 1) rotate(90) translate(-1 -1): 1 − cos(90°) rounds to 0.9999999999999999, then 2 in f32.
  expect(readSvgTransform("rotate(90 1 1)")).toEqual({ sx: cosine, ky: 1, kx: -1, sy: cosine, tx: 2, ty: 0 });
  // tan(45°) is 0.9999999999999999, 1 in f32.
  expect(readSvgTransform("skewX(45)")).toEqual({ sx: 1, ky: 0, kx: 1, sy: 1, tx: 0, ty: 0 });
  expect(readSvgTransform("skewY(45)")).toEqual({ sx: 1, ky: 1, kx: 0, sy: 1, tx: 0, ty: 0 });
});

test("gives nothing for lists that do not parse, and null for invalid transforms", () => {
  for (const text of [
    "foo(1)",
    "translate()",
    "translate(1 2 3)",
    "scale(1",
    "rotate(1 2)",
    "matrix(1 2 3)",
    "skewX(1 2)",
    "skewY()",
  ]) {
    expect(readSvgTransform(text)).toBeUndefined();
  }
  expect(readSvgTransform("scale(0)")).toBeNull();
  expect(readSvgTransform("scale(1 1e-50)")).toBeNull();
  expect(readSvgTransform("translate(1e39)")).toBeNull();
});
