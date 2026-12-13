import { expect, test } from "vitest";
import { arcTangent2, cosine, sine, tangent } from "@sharadox/brand-generator-web-library/correctly-rounded-math";

// The expected values are glibc 2.43's (what Rust's f64 methods return), where V8's `Math` functions differ or not.

test("gives glibc's sines, cosines and tangents where V8 differs", () => {
  expect(sine(-2.3561944901922836)).toBe(-0.7071067811865909);
  expect(sine(2.3561944901929848)).toBe(0.707106781186095);
  expect(cosine(-0.7853981633968083)).toBe(0.7071067811870001);
  expect(tangent(0.3926990816987204)).toBe(0.41421356237309065);
  expect(tangent(0.39269908169875795)).toBe(0.4142135623731346);
});

test("gives correctly rounded values in every quarter turn", () => {
  expect(sine(-10)).toBe(0.5440211108893698);
  expect(sine(3)).toBe(0.1411200080598672);
  expect(cosine(4)).toBe(-0.6536436208636119);
  expect(cosine(-3)).toBe(-0.9899924966004454);
  expect(cosine(Math.PI / 2)).toBe(6.123233995736766e-17);
  expect(tangent(2)).toBe(-2.185039863261519);
  expect(tangent(Math.PI / 4)).toBe(0.9999999999999999);
  // Again, from the cache.
  expect(sine(-10)).toBe(0.5440211108893698);
});

test("keeps tiny angles and refuses infinite ones", () => {
  expect(sine(1e-300)).toBe(1e-300);
  expect(tangent(-1e-300)).toBe(-1e-300);
  expect(cosine(1e-300)).toBe(1);
  expect(sine(Infinity)).toBeNaN();
  expect(cosine(NaN)).toBeNaN();
});

test("gives glibc's arc tangents in every quadrant", () => {
  expect(arcTangent2(-1, -4.440892294363961e-16)).toBe(-1.570796326794897);
  expect(arcTangent2(1, -8.673617379884035e-16)).toBe(1.5707963267948974);
  expect(arcTangent2(2, 1)).toBe(1.1071487177940904);
  expect(arcTangent2(1, -2)).toBe(2.677945044588987);
  expect(arcTangent2(-1, -2)).toBe(-2.677945044588987);
  expect(arcTangent2(1e-300, 1)).toBe(1e-300);
  // A subnormal over a normal: the ratio's fixed point is far below 2^-320, so it is zero.
  expect(arcTangent2(5e-324, -1)).toBe(Math.PI);
  expect(arcTangent2(1, 0)).toBe(Math.PI / 2);
  expect(arcTangent2(0, -1)).toBe(Math.PI);
  expect(Object.is(arcTangent2(-0, 1), -0)).toBe(true);
  expect(arcTangent2(NaN, 1)).toBeNaN();
  expect(arcTangent2(1, Infinity)).toBe(0);
});

test("starts its caches over once they are full", () => {
  for (let index = 1; index <= 4097; index += 1) {
    expect(Math.abs(cosine(index / 1000) - Math.cos(index / 1000))).toBeLessThan(1e-15);
  }
  expect(cosine(0.001)).toBe(Math.cos(0.001));
});
