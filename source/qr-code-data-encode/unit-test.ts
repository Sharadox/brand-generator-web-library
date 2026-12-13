import { expect, test } from "vitest";
import { encodeQrCodeData } from "@sharadox/brand-generator-web-library/qr-code-data-encode";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

test("encodes HELLO WORLD in alphanumeric mode (ISO 18004 example)", () => {
  expect(encodeQrCodeData(bytes("HELLO WORLD"), "Q", 1)).toEqual({
    version: 1,
    codewords: [
      0b00100000, 0b01011011, 0b00001011, 0b01111000, 0b11010001, 0b01110010, 0b11011100, 0b01001101, 0b01000011,
      0b01000000, 0b11101100, 0b00010001, 0b11101100,
    ],
  });
});

test("chooses the smallest version that fits", () => {
  expect(encodeQrCodeData(bytes("HELLO WORLD"), "Q").version).toBe(1);
  expect(encodeQrCodeData(bytes("HELLO WORLD"), "H").version).toBe(2);
  expect(encodeQrCodeData(bytes("This is a mixed data test. 1234567890"), "H").version).toBe(4);
});

test("encodes numeric, byte and kanji segments", () => {
  expect(encodeQrCodeData(bytes("01234567"), "H", 1).codewords.slice(0, 6)).toEqual([
    0b0001_0000, 0b001000_00, 0b00001100, 0b01010110, 0b01_100001, 0b1_0000000,
  ]);
  expect(encodeQrCodeData(bytes("a"), "L", 1).codewords.slice(0, 3)).toEqual([0b0100_0000, 0b0001_0110, 0b0001_0000]);
  // "中" is E4 B8 AD in UTF-8: the crate reads E4 B8 as a Shift JIS kanji, then AD as a byte.
  expect(encodeQrCodeData(bytes("中中中中"), "L", 1).codewords.length).toBe(19);
});

test("refuses content that does not fit", () => {
  expect(() => encodeQrCodeData(bytes(">>>>>>>>"), "H", 1)).toThrow(/does not fit/);
  expect(() => encodeQrCodeData(bytes("a".repeat(300)), "L", 5)).toThrow(/does not fit/);
  expect(() => encodeQrCodeData(bytes("1".repeat(7090)), "L")).toThrow(/does not fit/);
});
