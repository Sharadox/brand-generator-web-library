import { cosine, sine, tangent } from "@sharadox/brand-generator-web-library/correctly-rounded-math";
import type { Transform } from "@sharadox/brand-generator-web-library/transform/type";

const f32 = Math.fround;

/**
 * The identity transform.
 *
 * @example
 * concatenateTransforms(IDENTITY, IDENTITY); // IDENTITY
 */
export const IDENTITY: Transform = { sx: 1, ky: 0, kx: 0, sy: 1, tx: 0, ty: 0 };

/**
 * Whether a transform is the identity (tiny-skia's `is_identity`: -0 counts as 0).
 *
 * @param transform - The transform.
 * @returns Whether it changes nothing.
 * @example
 * isIdentity({ sx: 1, ky: 0, kx: 0, sy: 1, tx: 0, ty: -0 }); // true
 */
export function isIdentity(transform: Transform): boolean {
  return (
    transform.sx === 1 &&
    transform.ky === 0 &&
    transform.kx === 0 &&
    transform.sy === 1 &&
    transform.tx === 0 &&
    transform.ty === 0
  );
}

/**
 * tiny-skia-path 0.12's `a.pre_concat(b)` in f32: `b` applied first, then `a`.
 *
 * @param a - The outer transform (a parent's absolute transform).
 * @param b - The inner transform (a child's own transform).
 * @returns The combined transform.
 * @example
 * concatenateTransforms({ ...IDENTITY, sx: 2, sy: 2 }, { ...IDENTITY, tx: 3 }); // { sx: 2, …, tx: 6, ty: 0 }
 */
export function concatenateTransforms(a: Transform, b: Transform): Transform {
  if (isIdentity(a)) {
    return b;
  }
  if (isIdentity(b)) {
    return a;
  }
  if (!hasSkew(a) && !hasSkew(b)) {
    return {
      sx: f32(a.sx * b.sx),
      ky: 0,
      kx: 0,
      sy: f32(a.sy * b.sy),
      tx: f32(f32(a.sx * b.tx) + a.tx),
      ty: f32(f32(a.sy * b.ty) + a.ty),
    };
  }
  return {
    sx: multiplyAddMultiply(a.sx, b.sx, a.kx, b.ky),
    ky: multiplyAddMultiply(a.ky, b.sx, a.sy, b.ky),
    kx: multiplyAddMultiply(a.sx, b.kx, a.kx, b.sy),
    sy: multiplyAddMultiply(a.ky, b.kx, a.sy, b.sy),
    tx: f32(multiplyAddMultiply(a.sx, b.tx, a.kx, b.ty) + a.tx),
    ty: f32(multiplyAddMultiply(a.ky, b.tx, a.sy, b.ty) + a.ty),
  };
}

/**
 * Reads an SVG `transform` attribute like usvg 0.51: svgtypes 0.16 composes the list in f64, then it is rounded to
 * f32.
 *
 * @param text - The attribute's value.
 * @returns The transform, `undefined` when the list does not parse (usvg then ignores the attribute), or `null` when
 * it is not valid (not finite, or scaling to nothing: usvg then skips the element).
 * @example
 * readSvgTransform("translate(10 20) scale(2)"); // { sx: 2, ky: 0, kx: 0, sy: 2, tx: 10, ty: 20 }
 */
export function readSvgTransform(text: string): Transform | undefined | null {
  const parsed = parseTransformList(text);
  if (parsed === undefined) {
    return undefined;
  }
  const [a, b, c, d, e, f] = parsed.map(f32) as [number, number, number, number, number, number];
  const transform: Transform = { sx: a, ky: b, kx: c, sy: d, tx: e, ty: f };
  return isValid(transform) ? transform : null;
}

/** Whether a transform has a skew part. */
function hasSkew(transform: Transform): boolean {
  return transform.kx !== 0 || transform.ky !== 0;
}

/** tiny-skia's `mul_add_mul`: `a × b + c × d` in f64, rounded to f32. */
function multiplyAddMultiply(a: number, b: number, c: number, d: number): number {
  return f32(a * b + c * d);
}

/** tiny-skia's `is_valid`: finite, and neither scale is nearly zero. */
function isValid(transform: Transform): boolean {
  if (!Object.values(transform).every(Number.isFinite)) {
    return false;
  }
  const epsilon = 2 ** -23;
  const xScale = f32(Math.sqrt(f32(f32(transform.sx * transform.sx) + f32(transform.kx * transform.kx))));
  const yScale = f32(Math.sqrt(f32(f32(transform.ky * transform.ky) + f32(transform.sy * transform.sy))));
  return xScale > epsilon && yScale > epsilon;
}

/** svgtypes' `Transform::from_str`: the transform list composed in f64 as `[a, b, c, d, e, f]`. */
function parseTransformList(text: string): number[] | undefined {
  let matrix = [1, 0, 0, 1, 0, 0];
  let rest = text;
  const separator = "[ \\t\\n\\r]*";
  const number = "[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?";
  const item = new RegExp(
    `^${separator}([A-Za-z0-9_-]*)${separator}\\(${separator}((?:${number}${separator},?${separator})*)\\)${separator},?`,
  );
  for (;;) {
    rest = rest.replace(/^[ \t\n\r]+/, "");
    if (rest === "") {
      return matrix;
    }
    const match = item.exec(rest);
    if (match === null) {
      return undefined;
    }
    rest = rest.slice(match[0].length);
    const values = [...match[2]!.matchAll(new RegExp(number, "g"))].map((found) => Number(found[0]));
    const token = transformToken(match[1]!, values);
    if (token === undefined) {
      return undefined;
    }
    for (const step of token) {
      matrix = multiply(matrix, step);
    }
  }
}

/** The matrices of one transform function (several for a rotation around a point). */
function transformToken(name: string, values: number[]): number[][] | undefined {
  const [first = NaN, second, third] = values;
  const count = values.length;
  if (name === "matrix" && count === 6) {
    return [values];
  }
  if (name === "translate" && (count === 1 || count === 2)) {
    return [[1, 0, 0, 1, first, second ?? 0]];
  }
  if (name === "scale" && (count === 1 || count === 2)) {
    return [[first, 0, 0, second ?? first, 0, 0]];
  }
  if (name === "rotate" && (count === 1 || count === 3)) {
    const radians = first * (Math.PI / 180);
    const cos = cosine(radians);
    const sin = sine(radians);
    const rotation = [cos, sin, -sin, cos, 0, 0];
    return count === 1 ? [rotation] : [[1, 0, 0, 1, second!, third!], rotation, [1, 0, 0, 1, -second!, -third!]];
  }
  if (name === "skewX" && count === 1) {
    return [[1, 0, tangent(first * (Math.PI / 180)), 1, 0, 0]];
  }
  if (name === "skewY" && count === 1) {
    return [[1, tangent(first * (Math.PI / 180)), 0, 1, 0, 0]];
  }
  return undefined;
}

/** svgtypes' `multiply`, in f64. */
function multiply(first: number[], second: number[]): number[] {
  const [a1, b1, c1, d1, e1, f1] = first as [number, number, number, number, number, number];
  const [a2, b2, c2, d2, e2, f2] = second as [number, number, number, number, number, number];
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}
