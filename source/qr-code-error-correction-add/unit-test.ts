import { expect, test } from "vitest";
import { addQrCodeErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-error-correction-add";

const helloWorld = [
  0b00100000, 0b01011011, 0b00001011, 0b01111000, 0b11010001, 0b01110010, 0b11011100, 0b01001101, 0b01000011,
  0b01000000, 0b11101100, 0b00010001, 0b11101100,
];

test("adds the error correction of HELLO WORLD at version 1 level Q", () => {
  expect(addQrCodeErrorCorrection(helloWorld, 1, "Q")).toEqual({
    data: helloWorld,
    errorCorrection: [168, 72, 22, 82, 217, 54, 156, 0, 46, 15, 180, 122, 16],
  });
});

test("interleaves blocks of two sizes", () => {
  const data = Array.from({ length: 62 }, (_, index) => index);
  const { data: interleaved, errorCorrection } = addQrCodeErrorCorrection(data, 5, "Q");
  expect(interleaved.slice(0, 8)).toEqual([0, 15, 30, 46, 1, 16, 31, 47]);
  expect(interleaved.slice(-2)).toEqual([45, 61]);
  expect(errorCorrection).toHaveLength(4 * 18);
});
