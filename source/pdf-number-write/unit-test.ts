import { expect, test } from "vitest";
import { writePdfNumber } from "@sharadox/brand-generator-web-library/pdf-number-write";

const f32 = Math.fround;

test("writes integers as integers, as Rust's saturating cast sees them", () => {
  expect(writePdfNumber(89)).toBe("89");
  expect(writePdfNumber(-4)).toBe("-4");
  expect(writePdfNumber(-0)).toBe("0");
  // 2^31 is not an i32, but `2147483647 as f32` is 2^31 again.
  expect(writePdfNumber(2147483648)).toBe("2147483647");
});

test("writes other values as ryu's shortest f32 digits", () => {
  expect(writePdfNumber(f32(72 / f32(25.4)))).toBe("2.8346457");
  expect(writePdfNumber(f32(0.72))).toBe("0.72");
  expect(writePdfNumber(-0.25)).toBe("-0.25");
  expect(writePdfNumber(f32(0.00001))).toBe("0.00001");
  expect(writePdfNumber(f32(2.5e-6))).toBe("0.0000025");
  // Exactly between 6.1210937 and 6.1210938: ryu rounds to the even one.
  expect(writePdfNumber(6.12109375)).toBe("6.1210938");
  // Above i32: ryu's integer form.
  expect(writePdfNumber(3e9)).toBe("3000000000.0");
  expect(writePdfNumber(f32(123456.79))).toBe("123456.79");
});

test("writes extreme values through Rust's Display", () => {
  expect(writePdfNumber(f32(1e-7))).toBe("0.0000001");
  expect(writePdfNumber(f32(-1e-7))).toBe("-0.0000001");
  // The smallest f32, a subnormal.
  expect(writePdfNumber(f32(1e-45))).toBe(`0.${"0".repeat(44)}1`);
  expect(writePdfNumber(f32(1e12))).toBe("1000000000000");
  expect(writePdfNumber(NaN)).toBe("NaN");
  expect(writePdfNumber(Infinity)).toBe("inf");
  expect(writePdfNumber(-Infinity)).toBe("-inf");
});
