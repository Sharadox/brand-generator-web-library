import { expect, test } from "vitest";
import { getQrCodeBlockLayout } from "@sharadox/brand-generator-web-library/qr-code-block-layout";

test("gives the blocks of version 1 at level L", () => {
  expect(getQrCodeBlockLayout(1, "L")).toEqual({
    groups: [{ size: 19, count: 1 }],
    errorCorrectionBytes: 7,
    dataBytes: 19,
  });
});

test("gives both block groups of version 5 at level Q", () => {
  expect(getQrCodeBlockLayout(5, "Q")).toEqual({
    groups: [
      { size: 15, count: 2 },
      { size: 16, count: 2 },
    ],
    errorCorrectionBytes: 18,
    dataBytes: 62,
  });
});

test("gives the largest capacity at version 40 level L", () => {
  expect(getQrCodeBlockLayout(40, "L").dataBytes).toBe(2956);
  expect(getQrCodeBlockLayout(40, "H").dataBytes).toBe(1276);
});
