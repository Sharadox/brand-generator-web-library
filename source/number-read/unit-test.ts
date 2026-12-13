import { expect, test } from "vitest";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";

test("reads what Rust's f64 parser reads", () => {
  expect(readNumber("33.75")).toBe(33.75);
  expect(readNumber("-.5e2")).toBe(-50);
  expect(readNumber("1.")).toBe(1);
  expect(readNumber("+inf")).toBe(Infinity);
  expect(readNumber("-Infinity")).toBe(-Infinity);
  expect(readNumber("NaN")).toBeNaN();
  for (const text of ["", " 1", "0x10", "1,5", "e5", "."]) expect(readNumber(text)).toBeUndefined();
});
