import { expect, test } from "vitest";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

test("writes full precision without float noise or trailing zeros", () => {
  expect(writeNumber(16.875)).toBe("16.875");
  expect(writeNumber(270)).toBe("270");
  expect(writeNumber(100)).toBe("100");
  expect(writeNumber(1.6875)).toBe("1.6875");
  expect(writeNumber(0.1 + 0.2)).toBe("0.3");
  expect(writeNumber(40 + 86.614)).toBe("126.614");
  expect(writeNumber(1e21)).toBe("1000000000000000000000");
});

test("rounds at 12 decimals, ties to even, like Rust's {:.12}", () => {
  expect(writeNumber(1 / 3)).toBe("0.333333333333");
  expect(writeNumber(2 / 3)).toBe("0.666666666667");
  // 1/8192 = 0.0001220703125 exactly: a tie, kept even.
  expect(writeNumber(1 / 8192)).toBe("0.000122070312");
  expect(writeNumber(3 / 8192)).toBe("0.000366210938");
});

test("negative numbers keep their sign, and negative zero is 0", () => {
  expect(writeNumber(-2.5)).toBe("-2.5");
  expect(writeNumber(-0)).toBe("0");
  expect(writeNumber(-1e-15)).toBe("0");
  expect(writeNumber(0)).toBe("0");
});
