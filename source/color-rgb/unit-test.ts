import { expect, test } from "vitest";
import { writeRgb } from "@sharadox/brand-generator-web-library/color-rgb";

test("writes rgb() with spaces, or nothing", () => {
  expect(writeRgb("#a1a1a1")).toBe("rgb(161 161 161)");
  expect(writeRgb("#FFFFFF")).toBe("rgb(255 255 255)");
  expect(writeRgb("#fff")).toBeUndefined();
  expect(writeRgb("none")).toBeUndefined();
});
